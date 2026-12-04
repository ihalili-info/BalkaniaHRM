import { createSupabaseBrowserClient } from "./supabase";
import { joinName, splitFullName } from "./names";
import { listRosterShifts, matchShiftsToAttendance, toIsoDate, type ShiftAttendance } from "./roster-service";

function client() {
  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

async function unwrapFunctionError(error: { name?: string; message: string; context?: Response }): Promise<never> {
  if (error.name === "FunctionsFetchError") {
    throw new Error("Couldn't reach the server function. It may not be deployed to this Supabase project yet — see the setup notes for how to deploy it.");
  }
  const body = await error.context?.json?.().catch(() => null);
  throw new Error(body?.error ?? error.message);
}

export interface AdminEmployee {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  employeeCode: string;
  role: string;
  teamId: string | null;
  teamName: string | null;
  attendanceLocationId: string | null;
  attendanceLocationName: string | null;
  selfServiceAttendance: boolean;
  phoneClockOut: boolean;
  active: boolean;
  startDate: string | null;
}

const EMPLOYEE_COLUMNS =
  "id,full_name,first_name,last_name,employee_code,role,team_id,attendance_location_id,self_service_attendance,phone_clock_out,active,start_date,teams!profiles_team_id_fkey(name),attendance_locations!profiles_attendance_location_id_fkey(name)";

function mapEmployee(row: {
  id: string;
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  employee_code: string;
  role: string;
  team_id: string | null;
  attendance_location_id: string | null;
  self_service_attendance: boolean;
  phone_clock_out: boolean;
  active: boolean;
  start_date: string | null;
  teams: { name: string } | { name: string }[] | null;
  attendance_locations: { name: string } | { name: string }[] | null;
}): AdminEmployee {
  const team = Array.isArray(row.teams) ? row.teams[0] : row.teams;
  const location = Array.isArray(row.attendance_locations) ? row.attendance_locations[0] : row.attendance_locations;
  // Rows saved before the name/surname split have neither part yet.
  const parts = row.first_name || row.last_name ? { firstName: row.first_name ?? "", lastName: row.last_name ?? "" } : splitFullName(row.full_name);
  return {
    id: row.id,
    fullName: row.full_name,
    ...parts,
    employeeCode: row.employee_code,
    role: row.role,
    teamId: row.team_id,
    teamName: team?.name ?? null,
    attendanceLocationId: row.attendance_location_id,
    attendanceLocationName: location?.name ?? null,
    selfServiceAttendance: row.self_service_attendance,
    phoneClockOut: row.phone_clock_out,
    active: row.active,
    startDate: row.start_date,
  };
}

export async function listEmployees(): Promise<AdminEmployee[]> {
  const { data, error } = await client().from("profiles").select(EMPLOYEE_COLUMNS).order("full_name");
  if (error) throw error;
  return (data ?? []).map(mapEmployee);
}

export async function setEmployeeActive(employeeId: string, active: boolean): Promise<void> {
  const { data, error } = await client().functions.invoke("set-employee-active", { body: { employeeId, active } });
  if (error) return unwrapFunctionError(error);
  if (data?.error) throw new Error(data.error);
}

export interface CreateEmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  teamId?: string | null;
  attendanceLocationId?: string | null;
  selfServiceAttendance?: boolean;
  startDate?: string;
  ppsNumber?: string;
  dateOfBirth?: string;
  phoneNumber?: string;
  address?: string;
  placeOfBirth?: string;
}

export async function createEmployee(input: CreateEmployeeInput): Promise<AdminEmployee> {
  const { data, error } = await client().functions.invoke("create-employee", {
    body: {
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      // For a create-employee function deployed before first/last names existed.
      fullName: joinName(input.firstName, input.lastName),
      email: input.email,
      role: input.role,
      teamId: input.teamId || null,
      attendanceLocationId: input.attendanceLocationId || null,
      selfServiceAttendance: input.selfServiceAttendance ?? false,
      redirectTo: `${window.location.origin}/welcome`,
      startDate: input.startDate || undefined,
      ppsNumber: input.ppsNumber || undefined,
      dateOfBirth: input.dateOfBirth || undefined,
      phoneNumber: input.phoneNumber || undefined,
      address: input.address || undefined,
      placeOfBirth: input.placeOfBirth || undefined,
    },
  });
  if (error) return unwrapFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return {
    id: data.id,
    fullName: data.fullName,
    firstName: data.firstName ?? input.firstName.trim(),
    lastName: data.lastName ?? input.lastName.trim(),
    employeeCode: data.employeeCode,
    role: data.role,
    teamId: data.teamId ?? null,
    teamName: null,
    attendanceLocationId: data.attendanceLocationId ?? null,
    attendanceLocationName: null,
    selfServiceAttendance: data.selfServiceAttendance ?? false,
    phoneClockOut: false,
    active: true,
    startDate: data.startDate ?? null,
  };
}

export interface EmployeeDetails {
  ppsNumber: string | null;
  dateOfBirth: string | null;
  phoneNumber: string | null;
  address: string | null;
  placeOfBirth: string | null;
}

export async function getEmployeeDetails(employeeId: string): Promise<EmployeeDetails> {
  const { data, error } = await client()
    .from("employee_details")
    .select("pps_number,date_of_birth,phone_number,address,place_of_birth")
    .eq("employee_id", employeeId)
    .maybeSingle();
  if (error) throw error;
  return {
    ppsNumber: data?.pps_number ?? null,
    dateOfBirth: data?.date_of_birth ?? null,
    phoneNumber: data?.phone_number ?? null,
    address: data?.address ?? null,
    placeOfBirth: data?.place_of_birth ?? null,
  };
}

export async function upsertEmployeeDetails(employeeId: string, details: EmployeeDetails): Promise<void> {
  const { error } = await client()
    .from("employee_details")
    .upsert(
      {
        employee_id: employeeId,
        pps_number: details.ppsNumber || null,
        date_of_birth: details.dateOfBirth || null,
        phone_number: details.phoneNumber || null,
        address: details.address || null,
        place_of_birth: details.placeOfBirth || null,
      },
      { onConflict: "employee_id" },
    );
  if (error) throw error;
}

// -- Leaving details (20261118_employee_leaving_details.sql) --
// Kept in employee_details (HR + the employee only), not profiles, because the
// reason can be sensitive and managers read profiles.

export const LEAVING_REASONS = {
  resignation: "Resignation",
  dismissal: "Dismissal",
  redundancy: "Redundancy",
  end_of_contract: "End of fixed-term contract",
  retirement: "Retirement",
  other: "Other",
} as const;
export type LeavingReason = keyof typeof LEAVING_REASONS;

export interface LeavingDetails {
  leavingDate: string | null;
  leavingReason: LeavingReason | null;
  leavingNotes: string | null;
}

// Until the migration is applied the columns don't exist; reads then return
// nothing rather than breaking the screens that show them.
const missingLeavingColumns = (error: { message?: string } | null) => !!error?.message?.includes("leaving_");

export async function getLeavingDetails(employeeId: string): Promise<LeavingDetails> {
  const { data, error } = await client()
    .from("employee_details")
    .select("leaving_date,leaving_reason,leaving_notes")
    .eq("employee_id", employeeId)
    .maybeSingle();
  if (error && !missingLeavingColumns(error)) throw error;
  return {
    leavingDate: data?.leaving_date ?? null,
    leavingReason: (data?.leaving_reason as LeavingReason | null) ?? null,
    leavingNotes: data?.leaving_notes ?? null,
  };
}

// Everyone with a leaving date on file, for the Former employees list and the
// export. HR only (RLS); anyone else gets an empty map.
export async function listLeavingDetails(): Promise<Map<string, LeavingDetails>> {
  const { data, error } = await client()
    .from("employee_details")
    .select("employee_id,leaving_date,leaving_reason,leaving_notes")
    .not("leaving_date", "is", null);
  if (error) {
    if (missingLeavingColumns(error)) return new Map();
    throw error;
  }
  return new Map(
    (data ?? []).map((row) => [
      row.employee_id as string,
      { leavingDate: row.leaving_date, leavingReason: row.leaving_reason as LeavingReason | null, leavingNotes: row.leaving_notes },
    ]),
  );
}

// Upsert only writes these three columns, so PPS number, address etc. are untouched.
export async function saveLeavingDetails(employeeId: string, details: LeavingDetails): Promise<void> {
  const { error } = await client()
    .from("employee_details")
    .upsert(
      {
        employee_id: employeeId,
        leaving_date: details.leavingDate || null,
        leaving_reason: details.leavingReason || null,
        leaving_notes: details.leavingNotes?.trim() || null,
      },
      { onConflict: "employee_id" },
    );
  if (error) {
    if (missingLeavingColumns(error)) {
      throw new Error("Leaving details can't be saved yet: the database update for them (20261118_employee_leaving_details.sql) hasn't been applied.");
    }
    throw error;
  }
}

export interface UpdateEmployeeInput {
  id: string;
  firstName: string;
  lastName: string;
  employeeCode: string;
  role: string;
  teamId?: string | null;
  attendanceLocationId?: string | null;
  selfServiceAttendance?: boolean;
  phoneClockOut?: boolean;
  startDate?: string;
}

export async function updateEmployee(input: UpdateEmployeeInput): Promise<AdminEmployee> {
  const { data, error } = await client()
    .from("profiles")
    .update({
      first_name: input.firstName.trim(),
      last_name: input.lastName.trim(),
      full_name: joinName(input.firstName, input.lastName),
      employee_code: input.employeeCode,
      role: input.role,
      team_id: input.teamId || null,
      attendance_location_id: input.attendanceLocationId || null,
      ...(input.selfServiceAttendance !== undefined ? { self_service_attendance: input.selfServiceAttendance } : {}),
      ...(input.phoneClockOut !== undefined ? { phone_clock_out: input.phoneClockOut } : {}),
      ...(input.startDate ? { start_date: input.startDate } : {}),
    })
    .eq("id", input.id)
    .select(EMPLOYEE_COLUMNS)
    .single();
  if (error) throw error;
  return mapEmployee(data);
}

// Lets someone clock out from the app while still clocking in at the kiosk
// (20261022_phone_clock_out.sql). Separate from createEmployee so the
// create-employee Edge Function doesn't need redeploying for it. Goes through
// an RPC so managers can set it for their reports without broader profile
// write access (20261024_manager_phone_clock_out.sql).
export async function setPhoneClockOut(employeeId: string, enabled: boolean): Promise<void> {
  const { error } = await client().rpc("set_phone_clock_out", { p_employee_id: employeeId, p_enabled: enabled });
  if (error) throw error;
}

// Returns the address the reset was sent to, so the UI can confirm *where* it
// went -- HR can't see employee emails anywhere else in the admin portal.
export async function sendPasswordReset(employeeId: string): Promise<string> {
  const { data, error } = await client().functions.invoke("send-password-reset", {
    body: { employeeId, redirectTo: `${window.location.origin}/welcome` },
  });
  if (error) return unwrapFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data.email;
}

export async function deleteEmployee(employeeId: string): Promise<void> {
  const { data, error } = await client().functions.invoke("delete-employee", { body: { employeeId } });
  if (error) return unwrapFunctionError(error);
  if (data?.error) throw new Error(data.error);
}

export async function purgeEmployee(employeeId: string): Promise<void> {
  const { data, error } = await client().functions.invoke("purge-employee", { body: { employeeId } });
  if (error) return unwrapFunctionError(error);
  if (data?.error) throw new Error(data.error);
}

export interface AdminManagerOption {
  id: string;
  fullName: string;
}

export async function listManagers(): Promise<AdminManagerOption[]> {
  const { data, error } = await client()
    .from("profiles")
    .select("id,full_name")
    .in("role", ["manager", "hr_admin"])
    .eq("active", true)
    .order("full_name");
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, fullName: row.full_name }));
}

// Anyone senior enough to run a team day-to-day. Managers and HR admins stay
// eligible so a team can be led directly when there's no dedicated lead.
export async function listTeamLeadCandidates(): Promise<AdminManagerOption[]> {
  const { data, error } = await client()
    .from("profiles")
    .select("id,full_name")
    .in("role", ["team_lead", "manager", "hr_admin"])
    .eq("active", true)
    .order("full_name");
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, fullName: row.full_name }));
}

export interface AdminTeam {
  id: string;
  name: string;
  managerId: string | null;
  managerName: string | null;
  // The team this one sits under; its manager also supervises this team.
  parentTeamId: string | null;
  // Every lead has the same authority over the team (see team_leads).
  leads: Array<{ id: string; fullName: string }>;
}

const TEAM_COLUMNS =
  "id,name,manager_id,parent_team_id,manager:profiles!teams_manager_id_fkey(full_name),team_leads(employee_id,profiles(full_name))";

type NameEmbed = { full_name: string } | { full_name: string }[] | null | undefined;

function embeddedName(row: NameEmbed) {
  return (Array.isArray(row) ? row[0] : row)?.full_name ?? null;
}

function mapTeam(row: {
  id: string;
  name: string;
  manager_id: string | null;
  parent_team_id: string | null;
  manager?: NameEmbed;
  team_leads?: Array<{ employee_id: string; profiles?: NameEmbed }> | null;
}): AdminTeam {
  return {
    id: row.id,
    name: row.name,
    managerId: row.manager_id,
    managerName: embeddedName(row.manager),
    parentTeamId: row.parent_team_id,
    leads: (row.team_leads ?? [])
      .map((l) => ({ id: l.employee_id, fullName: embeddedName(l.profiles) ?? "Unknown" }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName)),
  };
}

export async function listTeams(): Promise<AdminTeam[]> {
  const { data, error } = await client().from("teams").select(TEAM_COLUMNS).order("name");
  if (error) throw error;
  return (data ?? []).map(mapTeam);
}

export interface TeamInput {
  name: string;
  managerId: string | null;
  parentTeamId: string | null;
  leadIds: string[];
}

// Makes team_leads match `leadIds` exactly. HR-only by RLS.
async function syncTeamLeads(teamId: string, leadIds: string[]): Promise<void> {
  let removal = client().from("team_leads").delete().eq("team_id", teamId);
  if (leadIds.length) removal = removal.not("employee_id", "in", `(${leadIds.join(",")})`);
  const { error: removeError } = await removal;
  if (removeError) throw removeError;
  if (leadIds.length) {
    const { error } = await client()
      .from("team_leads")
      .upsert(leadIds.map((employeeId) => ({ team_id: teamId, employee_id: employeeId })), { onConflict: "team_id,employee_id", ignoreDuplicates: true });
    if (error) throw error;
  }
}

async function reloadTeam(id: string): Promise<AdminTeam> {
  const { data, error } = await client().from("teams").select(TEAM_COLUMNS).eq("id", id).single();
  if (error) throw error;
  return mapTeam(data);
}

export async function createTeam(input: TeamInput): Promise<AdminTeam> {
  const { data, error } = await client()
    .from("teams")
    .insert({ name: input.name, manager_id: input.managerId || null, parent_team_id: input.parentTeamId || null })
    .select("id")
    .single();
  if (error) throw error;
  await syncTeamLeads(data.id, input.leadIds);
  return reloadTeam(data.id);
}

export async function updateTeam(id: string, input: TeamInput): Promise<AdminTeam> {
  const { error } = await client()
    .from("teams")
    .update({ name: input.name, manager_id: input.managerId || null, parent_team_id: input.parentTeamId || null })
    .eq("id", id);
  if (error) throw error;
  await syncTeamLeads(id, input.leadIds);
  return reloadTeam(id);
}

// Team ids in display order (each parent followed by its sub-teams) with
// their depth, for indented pickers.
export function teamTree(teams: AdminTeam[]): Array<{ team: AdminTeam; depth: number }> {
  const ids = new Set(teams.map((t) => t.id));
  const children = new Map<string | null, AdminTeam[]>();
  for (const t of teams) {
    const parent = t.parentTeamId && ids.has(t.parentTeamId) ? t.parentTeamId : null;
    children.set(parent, [...(children.get(parent) ?? []), t]);
  }
  const out: Array<{ team: AdminTeam; depth: number }> = [];
  const walk = (parent: string | null, depth: number) => {
    for (const t of (children.get(parent) ?? []).sort((a, b) => a.name.localeCompare(b.name))) {
      out.push({ team: t, depth });
      walk(t.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

// A team plus every team below it.
export function teamWithSubTeams(teamId: string, teams: AdminTeam[]): Set<string> {
  const result = new Set([teamId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const t of teams) {
      if (t.parentTeamId && result.has(t.parentTeamId) && !result.has(t.id)) {
        result.add(t.id);
        grew = true;
      }
    }
  }
  return result;
}

export interface AdminAttendanceLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

const ATTENDANCE_LOCATION_COLUMNS = "id,name,latitude,longitude,radius_meters";

function mapAttendanceLocation(row: { id: string; name: string; latitude: number; longitude: number; radius_meters: number }): AdminAttendanceLocation {
  return { id: row.id, name: row.name, latitude: row.latitude, longitude: row.longitude, radiusMeters: row.radius_meters };
}

export async function listAttendanceLocations(): Promise<AdminAttendanceLocation[]> {
  const { data, error } = await client().from("attendance_locations").select(ATTENDANCE_LOCATION_COLUMNS).order("name");
  if (error) throw error;
  return (data ?? []).map(mapAttendanceLocation);
}

export interface CreateAttendanceLocationInput {
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export async function createAttendanceLocation(input: CreateAttendanceLocationInput): Promise<AdminAttendanceLocation> {
  const { data, error } = await client()
    .from("attendance_locations")
    .insert({ name: input.name, latitude: input.latitude, longitude: input.longitude, radius_meters: input.radiusMeters })
    .select(ATTENDANCE_LOCATION_COLUMNS)
    .single();
  if (error) throw error;
  return mapAttendanceLocation(data);
}

export interface UpdateAttendanceLocationInput {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export async function updateAttendanceLocation(input: UpdateAttendanceLocationInput): Promise<AdminAttendanceLocation> {
  const { data, error } = await client()
    .from("attendance_locations")
    .update({ name: input.name, latitude: input.latitude, longitude: input.longitude, radius_meters: input.radiusMeters })
    .eq("id", input.id)
    .select(ATTENDANCE_LOCATION_COLUMNS)
    .single();
  if (error) throw error;
  return mapAttendanceLocation(data);
}

export interface AdminLeaveRequest {
  id: string;
  employeeId: string;
  leaveType: string;
  startsOn: string;
  endsOn: string;
  // Days this leave costs: calendar days minus bank holidays, fixed when it was requested.
  workingDays: number;
  status: string;
  // Sick leave only: the doctor's certificate, required before approval.
  medicalCertificatePath: string | null;
  employeeName: string;
}

export async function listPendingLeaveRequests(): Promise<AdminLeaveRequest[]> {
  const { data, error } = await client()
    .from("leave_requests")
    .select("id,employee_id,leave_type,starts_on,ends_on,working_days,status,medical_certificate_path,profiles!leave_requests_employee_id_fkey(full_name)")
    .eq("status", "pending")
    .order("created_at");
  if (error) throw error;
  return (data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      employeeId: row.employee_id,
      leaveType: row.leave_type,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      workingDays: row.working_days,
      status: row.status,
      medicalCertificatePath: row.medical_certificate_path,
      employeeName: profile?.full_name ?? "Unknown",
    };
  });
}

// Already-decided requests, newest first, so a manager can reverse a call a
// team lead made. RLS scopes the rows: leads see their team (read-only in the
// UI), managers see their teams, HR sees everyone.
// Most recently entered first; the Decided tab asks for more with "Show older".
export async function listReviewedLeaveRequests(limit = 100): Promise<AdminLeaveRequest[]> {
  const { data, error } = await client()
    .from("leave_requests")
    .select("id,employee_id,leave_type,starts_on,ends_on,working_days,status,medical_certificate_path,profiles!leave_requests_employee_id_fkey(full_name)")
    .in("status", ["approved", "rejected"])
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      employeeId: row.employee_id,
      leaveType: row.leave_type,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      workingDays: row.working_days,
      status: row.status,
      medicalCertificatePath: row.medical_certificate_path,
      employeeName: profile?.full_name ?? "Unknown",
    };
  });
}

export async function listUpcomingLeave(): Promise<AdminLeaveRequest[]> {
  // No status filter here (unlike listPendingLeaveRequests): a manager or HR
  // admin planning ahead needs to see approved leave too, not just requests
  // still awaiting a decision. RLS already scopes the visible rows to a
  // manager's own reports vs. everyone for HR admin.
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await client()
    .from("leave_requests")
    .select("id,employee_id,leave_type,starts_on,ends_on,working_days,status,medical_certificate_path,profiles!leave_requests_employee_id_fkey(full_name)")
    .in("status", ["pending", "approved"])
    .gte("ends_on", today)
    .order("starts_on");
  if (error) throw error;
  return (data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      employeeId: row.employee_id,
      leaveType: row.leave_type,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      workingDays: row.working_days,
      status: row.status,
      medicalCertificatePath: row.medical_certificate_path,
      employeeName: profile?.full_name ?? "Unknown",
    };
  });
}

// Withdraws a booked request and hands the days back. Server-side this sets
// status = 'cancelled' rather than deleting, so the record stays available for
// reporting; the admin lists filter cancelled rows out.
export async function cancelLeaveRequest(id: string, reason?: string): Promise<void> {
  const { error } = await client().rpc("cancel_leave_request", {
    p_request_id: id,
    p_reason: reason?.trim() || null,
  });
  if (error) throw error;
}

export async function reviewLeaveRequest(id: string, status: "approved" | "rejected", comment?: string) {
  const { data, error } = await client().rpc("review_leave_request", { p_request_id: id, p_status: status, p_comment: comment ?? null });
  if (error) throw error;
  return data;
}

export interface AdminLeaveBalance {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: string;
  entitlement: number;
  earned: number;
  used: number;
}

export async function listLeaveBalances(): Promise<AdminLeaveBalance[]> {
  // leave_balances_current is a view that computes "earned" live from monthly
  // accrual and is already scoped to the active Irish leave year (Apr-Mar) —
  // see 20260825_leave_year_accrual.sql. It has no foreign key of its own for
  // PostgREST to embed profiles through, so employee names are joined here.
  const [{ data, error }, employees] = await Promise.all([
    client().from("leave_balances_current").select("id,employee_id,leave_type,entitlement,earned,used").order("leave_type"),
    listEmployees(),
  ]);
  if (error) throw error;
  const nameById = new Map(employees.map((e) => [e.id, e.fullName]));
  return (data ?? []).map((row) => ({
    id: row.id,
    employeeId: row.employee_id,
    employeeName: nameById.get(row.employee_id) ?? "Unknown",
    leaveType: row.leave_type,
    entitlement: Number(row.entitlement),
    earned: Number(row.earned),
    used: Number(row.used),
  }));
}

// Approved leave still to come, in this leave year's balance: "used" on
// leave_balances is deducted at approval, so a holiday booked for next month
// is already in it. Splitting it out gives the balance as it stands today
// (earned - taken) next to the balance once booked leave is taken (earned -
// used). Keyed `${employeeId}:${leaveType}`, in the same counted days as
// "used" (leave_working_days: weekdays, no bank holidays).
export async function listBookedFutureLeave(today: string): Promise<Map<string, number>> {
  const annualYear = currentLeaveYearStart(new Date(`${today}T00:00:00`));
  const sickYear = currentSickYearStart(new Date(`${today}T00:00:00`));
  // The balance year a request counts against is the one it starts in.
  const yearOf = (leaveType: string) => (leaveType === "medical" ? sickYear : annualYear);
  const nextYear = (start: string) => `${Number(start.slice(0, 4)) + 1}${start.slice(4)}`;
  const { data, error } = await client()
    .from("leave_requests")
    .select("employee_id,leave_type,starts_on,ends_on,working_days")
    .eq("status", "approved")
    .gt("ends_on", today)
    .gte("starts_on", sickYear < annualYear ? sickYear : annualYear);
  if (error) throw error;
  const tomorrow = (() => {
    const d = new Date(`${today}T00:00:00`);
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  })();
  const booked = new Map<string, number>();
  await Promise.all(
    (data ?? []).map(async (row) => {
      const start = yearOf(row.leave_type);
      if (row.starts_on < start || row.starts_on >= nextYear(start)) return;
      let days = Number(row.working_days);
      // Leave that has already started: only the days after today are still to come.
      if (row.starts_on <= today) {
        const { data: left, error: rpcError } = await client().rpc("leave_working_days", {
          p_starts_on: tomorrow,
          p_ends_on: row.ends_on,
          p_leave_type: row.leave_type,
        });
        if (rpcError) throw rpcError;
        days = Number(left ?? 0);
      }
      const key = `${row.employee_id}:${row.leave_type}`;
      booked.set(key, (booked.get(key) ?? 0) + days);
    }),
  );
  return booked;
}

// Annual leave available to book today, per employee, so pending requests
// that would go below zero can be flagged (only HR can approve those --
// 20261025_negative_annual_leave_and_self_service_changes.sql).
export async function listAnnualLeaveAvailable(): Promise<Map<string, number>> {
  const { data, error } = await client().from("leave_balances_current").select("employee_id,earned,used").eq("leave_type", "annual");
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.employee_id as string, Number(row.earned) - Number(row.used)]));
}

export interface SetLeaveEntitlementInput {
  employeeId: string;
  leaveType: string;
  entitlement: number;
}

export async function setLeaveEntitlement(input: SetLeaveEntitlementInput): Promise<void> {
  // "earned" is no longer a stored column — it's computed live from entitlement
  // by leave_balances_current. Omitting leave_year_start lets its column default
  // (current_leave_year_start()) target this year's row, so this always creates
  // or updates the *current* leave year's entitlement, never a past year's.
  // "used" is deliberately left out so an existing balance's usage isn't reset
  // when HR updates the entitlement mid-year.
  const { error } = await client()
    .from("leave_balances")
    .upsert(
      { employee_id: input.employeeId, leave_type: input.leaveType, entitlement: input.entitlement },
      { onConflict: "employee_id,leave_type,leave_year_start" },
    );
  if (error) throw error;
}

// PostgREST returns at most 1000 rows per request; date-range reports over a
// month or more for the whole company exceed that, so read them page by page.
const PAGE_SIZE = 1000;
async function fetchAllPages<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

export interface AdminAttendanceSession {
  id: string;
  employeeId: string;
  workDate: string;
  state: string;
  clockedInAt: string | null;
  clockedOutAt: string | null;
  firstBreakStartedAt: string | null;
  firstBreakEndedAt: string | null;
  lunchStartedAt: string | null;
  lunchEndedAt: string | null;
  employeeName: string;
  employeeCode: string;
  locationStatus: string | null;
}

// One day, or an inclusive range when `toDate` is given.
export async function listAttendanceSessions(workDate: string, toDate: string = workDate): Promise<AdminAttendanceSession[]> {
  const data = await fetchAllPages((from, to) =>
    client()
      .from("attendance_sessions")
      .select(
        "id,employee_id,work_date,state,clocked_in_at,clocked_out_at,first_break_started_at,first_break_ended_at,lunch_started_at,lunch_ended_at,clock_in_location_status,profiles!attendance_sessions_employee_id_fkey(full_name,employee_code)",
      )
      .gte("work_date", workDate)
      .lte("work_date", toDate)
      .order("work_date")
      .order("clocked_in_at")
      .order("id")
      .range(from, to),
  );
  return data.map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      employeeId: row.employee_id,
      workDate: row.work_date,
      state: row.state,
      clockedInAt: row.clocked_in_at,
      clockedOutAt: row.clocked_out_at,
      firstBreakStartedAt: row.first_break_started_at,
      firstBreakEndedAt: row.first_break_ended_at,
      lunchStartedAt: row.lunch_started_at,
      lunchEndedAt: row.lunch_ended_at,
      employeeName: profile?.full_name ?? "Unknown",
      employeeCode: profile?.employee_code ?? "",
      locationStatus: row.clock_in_location_status,
    };
  });
}

export interface AdminWorkSchedule {
  id: string;
  name: string;
  branchName: string | null;
  startsAt: string;
  endsAt: string | null; // null = open-ended (no fixed finish)
  workingDays: number[];
  isDefault: boolean;
  color: string;
  unpaidBreakMinutes: number;
}

const SCHEDULE_COLUMNS = "id,name,branch_name,starts_at,ends_at,working_days,is_default,color,unpaid_break_minutes";

function mapWorkSchedule(row: {
  id: string;
  name: string;
  branch_name: string | null;
  starts_at: string;
  ends_at: string | null;
  working_days: number[] | null;
  is_default: boolean;
  color: string | null;
  unpaid_break_minutes: number | null;
}): AdminWorkSchedule {
  return {
    id: row.id,
    name: row.name,
    branchName: row.branch_name,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    workingDays: row.working_days ?? [],
    isDefault: row.is_default,
    color: row.color ?? "#232b6a",
    unpaidBreakMinutes: row.unpaid_break_minutes ?? 0,
  };
}

export async function listWorkSchedules(): Promise<AdminWorkSchedule[]> {
  const { data, error } = await client().from("work_schedules").select(SCHEDULE_COLUMNS).order("name");
  if (error) throw error;
  return (data ?? []).map(mapWorkSchedule);
}

export interface CreateWorkScheduleInput {
  name: string;
  branchName?: string | null;
  startsAt: string;
  endsAt: string | null;
  workingDays: number[];
  isDefault: boolean;
  color?: string;
  unpaidBreakMinutes?: number;
}

export async function createWorkSchedule(input: CreateWorkScheduleInput): Promise<AdminWorkSchedule> {
  // A single default is enforced by a partial unique index, so an existing
  // default must be cleared first rather than relying on insert order.
  if (input.isDefault) await clearDefaultWorkSchedule();
  const { data, error } = await client()
    .from("work_schedules")
    .insert({
      name: input.name,
      branch_name: input.branchName || null,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      working_days: input.workingDays,
      is_default: input.isDefault,
      color: input.color ?? "#232b6a",
      unpaid_break_minutes: input.unpaidBreakMinutes ?? 0,
    })
    .select(SCHEDULE_COLUMNS)
    .single();
  if (error) throw error;
  return mapWorkSchedule(data);
}

export async function updateWorkSchedule(id: string, input: CreateWorkScheduleInput): Promise<AdminWorkSchedule> {
  if (input.isDefault) await clearDefaultWorkSchedule(id);
  const { data, error } = await client()
    .from("work_schedules")
    .update({
      name: input.name,
      branch_name: input.branchName || null,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      working_days: input.workingDays,
      is_default: input.isDefault,
      color: input.color ?? "#232b6a",
      unpaid_break_minutes: input.unpaidBreakMinutes ?? 0,
    })
    .eq("id", id)
    .select(SCHEDULE_COLUMNS)
    .single();
  if (error) throw error;
  return mapWorkSchedule(data);
}

export async function deleteWorkSchedule(id: string): Promise<void> {
  const { error } = await client().from("work_schedules").delete().eq("id", id);
  if (error) throw error;
}

async function clearDefaultWorkSchedule(exceptId?: string): Promise<void> {
  let query = client().from("work_schedules").update({ is_default: false }).eq("is_default", true);
  if (exceptId) query = query.neq("id", exceptId);
  const { error } = await query;
  if (error) throw error;
}

export type AssetCategory = "laptop" | "phone" | "vehicle" | "tool" | "uniform" | "other";
export type AssetStatus = "available" | "assigned" | "retired";

export interface AdminAsset {
  id: string;
  assetTag: string;
  name: string;
  category: AssetCategory;
  serialNumber: string | null;
  notes: string | null;
  status: AssetStatus;
  holderId: string | null;
  holderName: string | null;
  assignedOn: string | null;
}

export async function listAssets(): Promise<AdminAsset[]> {
  // The active assignment is fetched separately rather than embedded: PostgREST
  // can't filter an embedded resource down to just the open row, and an asset
  // usually has several historical assignments alongside the current one.
  const [{ data, error }, active, employees] = await Promise.all([
    client().from("assets").select("id,asset_tag,name,category,serial_number,notes,status").order("asset_tag"),
    client().from("asset_assignments").select("asset_id,employee_id,assigned_on").is("returned_on", null),
    listEmployees(),
  ]);
  if (error) throw error;
  if (active.error) throw active.error;

  const nameById = new Map(employees.map((e) => [e.id, e.fullName]));
  const holderByAsset = new Map((active.data ?? []).map((row) => [row.asset_id, row]));

  return (data ?? []).map((row) => {
    const holder = holderByAsset.get(row.id);
    return {
      id: row.id,
      assetTag: row.asset_tag,
      name: row.name,
      category: row.category,
      serialNumber: row.serial_number,
      notes: row.notes,
      status: row.status,
      holderId: holder?.employee_id ?? null,
      holderName: holder ? nameById.get(holder.employee_id) ?? "Unknown" : null,
      assignedOn: holder?.assigned_on ?? null,
    };
  });
}

export interface CreateAssetInput {
  assetTag: string;
  name: string;
  category: AssetCategory;
  serialNumber?: string;
  notes?: string;
}

export async function createAsset(input: CreateAssetInput): Promise<void> {
  const { error } = await client().from("assets").insert({
    asset_tag: input.assetTag.trim(),
    name: input.name.trim(),
    category: input.category,
    serial_number: input.serialNumber?.trim() || null,
    notes: input.notes?.trim() || null,
  });
  if (error) throw error;
}

export async function setAssetRetired(assetId: string, retired: boolean): Promise<void> {
  const { error } = await client()
    .from("assets")
    .update({ status: retired ? "retired" : "available" })
    .eq("id", assetId);
  if (error) throw error;
}

export async function deleteAsset(assetId: string): Promise<void> {
  const { error } = await client().from("assets").delete().eq("id", assetId);
  if (error) throw error;
}

export async function assignAsset(assetId: string, employeeId: string, notes?: string): Promise<void> {
  const { error } = await client().rpc("assign_asset", {
    p_asset_id: assetId,
    p_employee_id: employeeId,
    p_notes: notes?.trim() || null,
  });
  if (error) throw error;
}

export async function returnAsset(assetId: string): Promise<void> {
  const { error } = await client().rpc("return_asset", { p_asset_id: assetId });
  if (error) throw error;
}

export interface AssetAssignmentRecord {
  id: string;
  assetName: string;
  assetTag: string;
  employeeName: string;
  assignedOn: string;
  returnedOn: string | null;
}

export async function listAssetHistory(assetId: string): Promise<AssetAssignmentRecord[]> {
  const [{ data, error }, employees] = await Promise.all([
    client()
      .from("asset_assignments")
      .select("id,employee_id,assigned_on,returned_on,assets!asset_assignments_asset_id_fkey(name,asset_tag)")
      .eq("asset_id", assetId)
      .order("assigned_on", { ascending: false }),
    listEmployees(),
  ]);
  if (error) throw error;
  const nameById = new Map(employees.map((e) => [e.id, e.fullName]));
  return (data ?? []).map((row) => {
    const asset = Array.isArray(row.assets) ? row.assets[0] : row.assets;
    return {
      id: row.id,
      assetName: asset?.name ?? "Unknown",
      assetTag: asset?.asset_tag ?? "",
      employeeName: nameById.get(row.employee_id) ?? "Unknown",
      assignedOn: row.assigned_on,
      returnedOn: row.returned_on,
    };
  });
}

export interface AdminDevice {
  id: string;
  label: string;
  active: boolean;
  paired: boolean;
  lastSeenAt: string | null;
  createdAt: string;
}

export async function listAttendanceDevices(): Promise<AdminDevice[]> {
  const { data, error } = await client().from("attendance_devices").select("id,label,active,paired,last_seen_at,created_at").order("created_at");
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, label: row.label, active: row.active, paired: row.paired, lastSeenAt: row.last_seen_at, createdAt: row.created_at }));
}

export interface RegisteredDevice {
  id: string;
  label: string;
  pin: string;
}

export async function registerDevice(label: string): Promise<RegisteredDevice> {
  const { data, error } = await client().rpc("register_attendance_device", { p_label: label });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return { id: row.id, label: row.label, pin: row.pin };
}

export async function regenerateDevicePin(deviceId: string): Promise<string> {
  const { data, error } = await client().rpc("regenerate_device_pin", { p_device_id: deviceId });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return row.pin;
}

export async function setDeviceActive(deviceId: string, active: boolean): Promise<void> {
  const { error } = await client().rpc("set_device_active", { p_device_id: deviceId, p_active: active });
  if (error) throw error;
}

export async function deleteAttendanceDevice(deviceId: string): Promise<void> {
  const { error } = await client().rpc("delete_attendance_device", { p_device_id: deviceId });
  if (error) throw error;
}

export type DisciplinarySeverity = "verbal_warning" | "written_warning" | "final_warning" | "suspension" | "termination_notice";

export interface AdminDisciplinaryAction {
  id: string;
  employeeName: string;
  employeeCode: string;
  severity: DisciplinarySeverity;
  reason: string;
  details: string | null;
  occurredOn: string;
}

export async function listDisciplinaryActions(): Promise<AdminDisciplinaryAction[]> {
  const { data, error } = await client()
    .from("disciplinary_actions")
    .select("id,severity,reason,details,occurred_on,profiles!disciplinary_actions_employee_id_fkey(full_name,employee_code)")
    .order("occurred_on", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      employeeName: profile?.full_name ?? "Unknown",
      employeeCode: profile?.employee_code ?? "",
      severity: row.severity,
      reason: row.reason,
      details: row.details,
      occurredOn: row.occurred_on,
    };
  });
}

export interface IssueDisciplinaryInput {
  employeeId: string;
  severity: DisciplinarySeverity;
  reason: string;
  details?: string;
  occurredOn: string;
}

export async function issueDisciplinaryAction(input: IssueDisciplinaryInput): Promise<void> {
  const { error } = await client().rpc("issue_disciplinary_action", {
    p_employee_id: input.employeeId,
    p_severity: input.severity,
    p_reason: input.reason,
    p_details: input.details || null,
    p_occurred_on: input.occurredOn,
  });
  if (error) throw error;
}

export async function deleteDisciplinaryAction(id: string): Promise<void> {
  const { error } = await client().from("disciplinary_actions").delete().eq("id", id);
  if (error) throw error;
}

export interface DashboardStats {
  totalEmployees: number;
  workingNow: number;
  pendingLeave: number;
  attendanceRate: number;
  // Today's attendance panel
  sessions: AdminAttendanceSession[];
  notInYet: Array<{ id: string; fullName: string }>;
  onLeave: Array<{ employeeName: string; leaveType: string }>;
  // Today's published roster matched to clock-ins (empty if the roster isn't used).
  rosterToday: Array<ShiftAttendance & { employeeName: string }>;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  // attendance_sessions.work_date defaults to the database's current_date (UTC),
  // so "today" is taken in UTC here too to match it.
  const today = new Date().toISOString().slice(0, 10);
  const localToday = toIsoDate(new Date());
  const [employees, sessions, pending, onLeave, roster] = await Promise.all([
    listEmployees(),
    listAttendanceSessions(today),
    listPendingLeaveRequests(),
    client()
      .rpc("who_is_on_leave_today")
      .then(({ data, error }) => {
        if (error) throw error;
        return ((data ?? []) as Array<{ employee_name: string; leave_type: string }>).map((r) => ({ employeeName: r.employee_name, leaveType: r.leave_type }));
      }),
    // The roster is optional: before the shift_rosters migration (or for teams
    // that don't use it) the dashboard just works without it.
    listRosterShifts(localToday, localToday, { publishedOnly: true }).catch(() => []),
  ]);
  // Only people expected to clock in: active, and not the shared kiosk account.
  const staff = employees.filter((e) => e.active && e.role !== "kiosk");
  const staffIds = new Set(staff.map((e) => e.id));
  const staffSessions = sessions.filter((s) => staffIds.has(s.employeeId));
  const clockedIn = new Set(staffSessions.map((s) => s.employeeId));
  const onLeaveNames = new Set(onLeave.map((l) => l.employeeName));
  const nameById = new Map(staff.map((e) => [e.id, e.fullName]));
  const rosterToday = matchShiftsToAttendance(
    roster.filter((s) => staffIds.has(s.employeeId)),
    staffSessions.map((s) => ({ employeeId: s.employeeId, clockedInAt: s.clockedInAt })),
  ).map((r) => ({ ...r, employeeName: nameById.get(r.shift.employeeId) ?? "Unknown" }));
  // With a roster, "not in yet" means rostered and not clocked in; people with
  // no shift today are off, not missing. Without one, it's everyone not in.
  const notInYet = (
    rosterToday.length > 0
      ? rosterToday.filter((r) => r.status === "awaiting" || r.status === "upcoming" || r.status === "no_show").map((r) => ({ id: r.shift.employeeId, fullName: r.employeeName }))
      : staff.filter((e) => !clockedIn.has(e.id) && !onLeaveNames.has(e.fullName)).map((e) => ({ id: e.id, fullName: e.fullName }))
  ).sort((x, y) => x.fullName.localeCompare(y.fullName));
  const workingNow = staffSessions.filter((s) => s.state === "working" || s.state === "on_break" || s.state === "on_lunch").length;
  // Expected = people rostered today when a roster exists, else all staff not on leave.
  const expected = rosterToday.length > 0 ? rosterToday.filter((r) => r.status !== "upcoming").length : staff.length - onLeave.length;
  const attendanceRate = expected > 0 ? Math.min(100, Math.round((staffSessions.length / expected) * 100)) : 0;
  return {
    totalEmployees: staff.length,
    workingNow,
    pendingLeave: pending.length,
    attendanceRate,
    sessions: staffSessions,
    notInYet,
    onLeave,
    rosterToday,
  };
}

export interface AdminHoliday {
  id: string;
  date: string;
  name: string;
}

export async function listAdminHolidays(): Promise<AdminHoliday[]> {
  const { data, error } = await client().from("holidays").select("id,holiday_date,name").order("holiday_date");
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, date: row.holiday_date, name: row.name }));
}

export async function addHoliday(date: string, name: string): Promise<void> {
  const { error } = await client().from("holidays").insert({ holiday_date: date, name });
  if (error) throw error;
}

export async function deleteHoliday(id: string): Promise<void> {
  const { error } = await client().from("holidays").delete().eq("id", id);
  if (error) throw error;
}

export async function seedBankHolidays(year: number): Promise<void> {
  const { error } = await client().rpc("seed_irish_bank_holidays", { p_year: year });
  if (error) throw error;
}

export interface AdminTimesheetRow {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  workDate: string;
  state: string;
  clockedInAt: string | null;
  clockedOutAt: string | null;
  firstBreakStartedAt: string | null;
  firstBreakEndedAt: string | null;
  lunchStartedAt: string | null;
  lunchEndedAt: string | null;
}

// An attendance event someone else keyed in: HR or a manager recording it on
// the employee's behalf (possibly backdated), or the automatic clock-out when
// an account is deactivated. For the audit trail on the timesheet report.
export interface AttendanceEntryByOther {
  employeeId: string;
  eventType: string;
  occurredAt: string;
  // When it was actually entered -- later than occurredAt if backdated.
  enteredAt: string;
  // Who entered it; null for the automatic clock-out, or for entries made
  // before recorded_by existed (20261116_record_retention_and_audit.sql).
  recordedBy: string | null;
}

export async function listAttendanceEntriesByOthers(startDate: string, endDate: string): Promise<AttendanceEntryByOther[]> {
  // A day's events can fall just outside its date (UTC offset, night shifts).
  const from = new Date(`${startDate}T00:00:00`);
  from.setDate(from.getDate() - 1);
  const to = new Date(`${endDate}T00:00:00`);
  to.setDate(to.getDate() + 2);
  const query = (columns: string) =>
    fetchAllPages((rangeFrom, rangeTo) =>
      client()
        .from("attendance_events")
        .select(columns)
        .gte("occurred_at", from.toISOString())
        .lt("occurred_at", to.toISOString())
        .order("occurred_at")
        .order("id")
        .range(rangeFrom, rangeTo),
    );
  type Row = { employee_id: string; event_type: string; occurred_at: string; created_at: string; source: string; recorded_by?: string | null };
  let rows: Row[];
  try {
    rows = (await query("employee_id,event_type,occurred_at,created_at,source,recorded_by")) as unknown as Row[];
  } catch {
    // recorded_by not migrated yet: fall back to source alone.
    rows = (await query("employee_id,event_type,occurred_at,created_at,source")) as unknown as Row[];
  }
  return rows
    .filter((r) => r.source === "admin" || (r.recorded_by != null && r.recorded_by !== r.employee_id))
    .map((r) => ({
      employeeId: r.employee_id,
      eventType: r.event_type,
      occurredAt: r.occurred_at,
      enteredAt: r.created_at,
      recordedBy: r.recorded_by ?? null,
    }));
}

export async function listTimesheet(startDate: string, endDate: string): Promise<AdminTimesheetRow[]> {
  const data = await fetchAllPages((from, to) =>
    client()
      .from("attendance_sessions")
      .select(
        "employee_id,work_date,state,clocked_in_at,clocked_out_at,first_break_started_at,first_break_ended_at,lunch_started_at,lunch_ended_at,profiles!attendance_sessions_employee_id_fkey(full_name,employee_code)",
      )
      .gte("work_date", startDate)
      .lte("work_date", endDate)
      .order("work_date")
      .order("id")
      .range(from, to),
  );
  return data.map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      employeeId: row.employee_id,
      employeeName: profile?.full_name ?? "Unknown",
      employeeCode: profile?.employee_code ?? "",
      workDate: row.work_date,
      state: row.state,
      clockedInAt: row.clocked_in_at,
      clockedOutAt: row.clocked_out_at,
      firstBreakStartedAt: row.first_break_started_at,
      firstBreakEndedAt: row.first_break_ended_at,
      lunchStartedAt: row.lunch_started_at,
      lunchEndedAt: row.lunch_ended_at,
    };
  });
}

// Sets this leave year's balance so that today's available days equal
// `remaining` (see 20261009_leave_opening_balance.sql). `entitlement` is the
// yearly allowance that keeps accruing monthly on top; null keeps the current one.
export async function setOpeningLeaveBalance(employeeId: string, leaveType: "annual" | "medical" | "other", remaining: number, entitlement: number | null): Promise<void> {
  const { error } = await client().rpc("set_opening_leave_balance", {
    p_employee_id: employeeId,
    p_leave_type: leaveType,
    p_remaining: remaining,
    p_entitlement: entitlement,
  });
  if (error) throw error;
}

// Sign-in email lives in auth.users, so reads and changes go through the
// HR-only employee-email Edge Function.
export async function getEmployeeEmail(employeeId: string): Promise<string | null> {
  const { data, error } = await client().functions.invoke("employee-email", { body: { employeeId } });
  if (error) return unwrapFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data?.email ?? null;
}

export async function updateEmployeeEmail(employeeId: string, email: string): Promise<string> {
  const { data, error } = await client().functions.invoke("employee-email", { body: { employeeId, email } });
  if (error) return unwrapFunctionError(error);
  if (data?.error) throw new Error(data.error);
  return data.email;
}

// Full edit of a current-year balance from Leave management (see
// 20261010_edit_leave_balance.sql). `remaining` null keeps the current
// adjustment, so changing `used` moves remaining by the same amount.
export async function setLeaveBalance(input: {
  employeeId: string;
  leaveType: string;
  entitlement: number;
  used: number;
  remaining: number | null;
}): Promise<void> {
  const { error } = await client().rpc("set_leave_balance", {
    p_employee_id: input.employeeId,
    p_leave_type: input.leaveType,
    p_entitlement: input.entitlement,
    p_used: input.used,
    p_remaining: input.remaining,
  });
  if (error) throw error;
}

// Partial updates used by "Update existing employees" in the import dialog:
// only the keys passed are written, so blank spreadsheet cells never wipe data.
export async function updateEmployeeProfileFields(employeeId: string, patch: { start_date?: string; team_id?: string; first_name?: string; last_name?: string }): Promise<void> {
  if (Object.keys(patch).length === 0) return;
  const { error } = await client().from("profiles").update(patch).eq("id", employeeId);
  if (error) throw error;
}

export async function updateEmployeeDetailsFields(
  employeeId: string,
  patch: { date_of_birth?: string; phone_number?: string; address?: string },
): Promise<void> {
  if (Object.keys(patch).length === 0) return;
  // PostgREST upsert only writes the columns in the payload, so PPS number and
  // place of birth are left as they are.
  const { error } = await client().from("employee_details").upsert({ employee_id: employeeId, ...patch }, { onConflict: "employee_id" });
  if (error) throw error;
}

// Start of the current Irish leave year (1 April), matching
// current_leave_year_start() in the database.
export function currentLeaveYearStart(today = new Date()): string {
  const year = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
  return `${year}-04-01`;
}

// Sick leave runs on the calendar year (Sick Leave Act 2022), not the April
// leave year -- see 20261021_statutory_sick_leave.sql.
export function currentSickYearStart(today = new Date()): string {
  return `${today.getFullYear()}-01-01`;
}

// All sick ("medical") leave touching the current sick year, any status
// except cancelled -- for the Sick leave report. Unlike listReviewedLeaveRequests
// this isn't capped, since totals must include every request. RLS scopes rows
// (HR: everyone; managers/leads: their people).
export async function listSickLeave(fromDate = currentSickYearStart()): Promise<AdminLeaveRequest[]> {
  const { data, error } = await client()
    .from("leave_requests")
    .select("id,employee_id,leave_type,starts_on,ends_on,working_days,status,medical_certificate_path,profiles!leave_requests_employee_id_fkey(full_name)")
    .eq("leave_type", "medical")
    .in("status", ["pending", "approved", "rejected"])
    .gte("ends_on", fromDate)
    .order("starts_on", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      id: row.id,
      employeeId: row.employee_id,
      leaveType: row.leave_type,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      workingDays: row.working_days,
      status: row.status,
      medicalCertificatePath: row.medical_certificate_path,
      employeeName: profile?.full_name ?? "Unknown",
    };
  });
}

// Company-wide switch: when on, phone clock-ins in office mode must be inside
// the employee's approved location (enforced in record_attendance_event, see
// 20261019_geofence_toggle.sql). HR-only to change.
export async function getGeofenceEnforced(): Promise<boolean> {
  const { data, error } = await client().from("app_settings").select("geofence_enforced").maybeSingle();
  if (error) throw error;
  return data?.geofence_enforced ?? false;
}

export async function setGeofenceEnforced(enforced: boolean): Promise<void> {
  const { data: auth } = await client().auth.getSession();
  const { data, error } = await client()
    .from("app_settings")
    .update({ geofence_enforced: enforced, updated_at: new Date().toISOString(), updated_by: auth.session?.user.id ?? null })
    .eq("id", true)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("Only HR can change this setting.");
}
