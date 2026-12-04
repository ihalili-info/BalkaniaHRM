-- One-off data fix (applied to production 2026-12-04).
--
-- Two opening balances were entered from October figures that hadn't yet
-- deducted leave already approved in the app at the time. set_opening_leave_balance
-- treats "remaining" as the balance after ALL approved leave, so it added those
-- days back (adjustment = remaining - accrued + used): 3 days for one employee,
-- 10 for the other.
--
-- Re-base both to HR's confirmed figures (remaining after all booked leave).
-- On a fresh database these ids don't exist, so this is a no-op there.
update leave_balances lb
set adjustment = round(t.remaining + lb.used - public.leave_accrued(lb.leave_type, lb.entitlement, lb.leave_year_start, p.start_date, current_date), 2)
from (values
  ('2fa9facc-8282-4a4f-ade7-dd3be73ee1a5'::uuid, 5.28::numeric),  -- 7.61 Oct + 1.67 Nov - 4 taken
  ('7ed0639b-ebef-4e2a-9140-dd97e8e80c17'::uuid, 7.76::numeric)   -- 16.09 Oct + 1.67 Nov - 10 booked
) t(id, remaining), profiles p
where lb.id = t.id and p.id = lb.employee_id;
