-- Email HR when an employee cancels their own leave.
--
-- The email is sent by the notify-leave-cancelled Edge Function, which the
-- PWA calls straight after a successful cancel (Postgres can't send SMTP, and
-- this project has no pg_cron / pg_net for a background sender). This
-- migration records what the function needs to describe the cancellation and
-- to send it only once:
--
--   cancelled_at              when the request became cancelled
--   cancelled_from            its status just before: 'approved' (days went
--                             back to the balance, rota may need refilling)
--                             or 'pending' (a request HR hadn't decided yet)
--   cancellation_notified_at  set by the function when it claims the email,
--                             so calling it twice can't send it twice
--
-- Stamped by a trigger rather than inside cancel_leave_request, so every path
-- that cancels (HR, manager, employee, change_leave_request_dates) records it
-- without touching those functions.

alter table public.leave_requests
  add column cancelled_at timestamptz,
  add column cancelled_from text,
  add column cancellation_notified_at timestamptz;

create or replace function public._stamp_leave_cancellation()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status::text = 'cancelled' and old.status::text <> 'cancelled' then
    new.cancelled_at := now();
    new.cancelled_from := old.status::text;
  end if;
  return new;
end; $$;

revoke all on function public._stamp_leave_cancellation() from public, anon, authenticated;

create trigger leave_requests_stamp_cancellation
  before update of status on public.leave_requests
  for each row execute function public._stamp_leave_cancellation();
