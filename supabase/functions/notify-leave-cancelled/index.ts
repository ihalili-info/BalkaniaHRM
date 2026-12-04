// Supabase Edge Function: notify-leave-cancelled
//
// Emails every active HR admin when an employee cancels their own leave (or
// withdraws a leave request) from the app. The PWA calls it right after
// cancel_leave_request succeeds, with the employee's own JWT.
//
// It only ever describes a cancellation that really happened: the request
// must belong to the caller, be cancelled, have been cancelled in the last
// hour, and not have been emailed already. cancellation_notified_at is
// claimed atomically before sending, so repeated calls can't send twice
// (20261204_leave_cancellation_notifications.sql).
//
// Uses the same SMTP secrets as the other email functions:
//   supabase secrets set SMTP_HOST=... SMTP_PORT=465 SMTP_USER=... SMTP_PASS=... \
//     SMTP_FROM='HR Balkania <no-reply@balkania.ie>'
//   supabase secrets set APP_URL=https://hrm.balkania.ie   (optional: adds a link)
//   supabase functions deploy notify-leave-cancelled

import { createClient } from "jsr:@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const TYPE_LABELS: Record<string, string> = { annual: "annual", medical: "sick", unpaid: "unpaid", other: "other" };

function irishDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

function irishDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Dublin",
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const callerClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const {
    data: { user: caller },
  } = await callerClient.auth.getUser();
  if (!caller) return json({ error: "Authentication required." }, 401);

  let body: { requestId?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }
  const requestId = body.requestId?.trim();
  if (!requestId) return json({ error: "requestId is required." }, 400);

  const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: request, error: requestError } = await admin
    .from("leave_requests")
    .select("id,employee_id,leave_type,starts_on,ends_on,working_days,status,note,cancelled_at,cancelled_from,cancellation_notified_at")
    .eq("id", requestId)
    .maybeSingle();
  if (requestError) return json({ error: requestError.message }, 500);
  if (!request || request.employee_id !== caller.id) return json({ error: "Leave request not found." }, 404);

  const recentlyCancelled = request.cancelled_at && Date.now() - new Date(request.cancelled_at).getTime() < 60 * 60 * 1000;
  if (request.status !== "cancelled" || !recentlyCancelled || request.cancellation_notified_at) {
    return json({ sent: 0, skipped: true });
  }

  // Claim it first: only the call that flips null -> now() sends.
  const { data: claimed, error: claimError } = await admin
    .from("leave_requests")
    .update({ cancellation_notified_at: new Date().toISOString() })
    .eq("id", requestId)
    .is("cancellation_notified_at", null)
    .select("id");
  if (claimError) return json({ error: claimError.message }, 500);
  if (!claimed || claimed.length === 0) return json({ sent: 0, skipped: true });
  const release = () => admin.from("leave_requests").update({ cancellation_notified_at: null }).eq("id", requestId);

  const [{ data: employee }, { data: hrAdmins, error: hrError }] = await Promise.all([
    admin.from("profiles").select("full_name,employee_code,teams!profiles_team_id_fkey(name)").eq("id", request.employee_id).maybeSingle(),
    admin.from("profiles").select("id,full_name").eq("role", "hr_admin").eq("active", true),
  ]);
  if (hrError) {
    await release();
    return json({ error: hrError.message }, 500);
  }

  // Emails live in auth.users, so they're read with the admin API.
  const recipients: Array<{ email: string; name: string }> = [];
  for (const hr of hrAdmins ?? []) {
    if (hr.id === caller.id) continue; // an HR admin cancelling their own leave
    const { data } = await admin.auth.admin.getUserById(hr.id);
    if (data?.user?.email) recipients.push({ email: data.user.email, name: hr.full_name });
  }
  if (recipients.length === 0) return json({ sent: 0, note: "No active HR admin with an email address." });

  const smtpHost = Deno.env.get("SMTP_HOST");
  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = Deno.env.get("SMTP_PASS");
  const smtpFrom = Deno.env.get("SMTP_FROM");
  if (!smtpHost || !smtpUser || !smtpPass || !smtpFrom) {
    await release();
    return json({ error: "SMTP_HOST, SMTP_USER, SMTP_PASS and SMTP_FROM must all be set." }, 500);
  }
  const smtpPort = Number(Deno.env.get("SMTP_PORT") ?? 465);

  const team = Array.isArray(employee?.teams) ? employee?.teams[0] : employee?.teams;
  const name = employee?.full_name ?? "An employee";
  const type = TYPE_LABELS[request.leave_type] ?? request.leave_type;
  const when =
    request.starts_on === request.ends_on
      ? irishDate(request.starts_on)
      : `${irishDate(request.starts_on)} – ${irishDate(request.ends_on)}`;
  const days = `${request.working_days} working day${request.working_days === 1 ? "" : "s"}`;
  const wasApproved = request.cancelled_from === "approved";
  const appUrl = Deno.env.get("APP_URL")?.replace(/\/$/, "");

  const subject = wasApproved
    ? `${name} cancelled their ${type} leave (${when})`
    : `${name} withdrew their ${type} leave request (${when})`;

  const client = new SMTPClient({
    connection: {
      hostname: smtpHost,
      port: smtpPort,
      // 465 is implicit TLS (SMTPS); 587 negotiates STARTTLS instead.
      tls: smtpPort === 465,
      auth: { username: smtpUser, password: smtpPass },
    },
  });

  const failures: string[] = [];
  try {
    for (const r of recipients) {
      const content = [
        `${r.name},`,
        ``,
        wasApproved
          ? `${name} has cancelled approved ${type} leave in the Balkania HR app.`
          : `${name} has withdrawn a ${type} leave request that hadn't been decided yet.`,
        ``,
        `Employee:   ${name}${employee?.employee_code ? ` (${employee.employee_code})` : ""}${team?.name ? `, ${team.name}` : ""}`,
        `Leave:      ${type[0].toUpperCase()}${type.slice(1)}`,
        `Dates:      ${when} (${days})`,
        `Was:        ${wasApproved ? "Approved" : "Pending approval"}`,
        `Cancelled:  ${irishDateTime(request.cancelled_at!)}`,
        ...(request.note ? [`Note:       ${request.note}`] : []),
        ``,
        wasApproved
          ? `The ${days} have gone back to their balance. If they were covered on the roster, they may need rostering again for those dates.`
          : `No days had been taken off their balance.`,
        ...(appUrl ? [``, `Leave planner: ${appUrl}/admin`] : []),
        ``,
        `This is an automatic notice from Balkania HR.`,
      ].join("\n");
      try {
        await client.send({ from: smtpFrom, to: r.email, subject, content });
      } catch (err) {
        failures.push(`${r.email}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  } finally {
    await client.close().catch(() => undefined);
  }

  // Nobody reached: release the claim so a retry can send it.
  if (failures.length === recipients.length) {
    await release();
    return json({ error: "Couldn't send the email.", failures }, 500);
  }
  return json({ sent: recipients.length - failures.length, failures: failures.length ? failures : undefined });
});
