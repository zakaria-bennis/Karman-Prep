-- ============================================================
-- A school seat's Practice plan ends with the school's paid time (founder, 2026-11-29: "fix ... all
-- the other stuff"; the finding was that a school seat's Practice plan never ended).
--
-- From now on the code sets plan_grants.expires_at on every school seat: when a student joins
-- (src/lib/school/plan-bridge.ts) and whenever the school's renewal subscription changes in Stripe
-- (src/lib/billing/stripe-events.ts, onSchoolSubscription). This backfills the seats granted before:
--   - a school still in its free year, with a renewal set up but not yet charged, or cancelled: the
--     seat ends at the end of free_until, everywhere (12:00 UTC the next day, the same rule the code
--     uses: billing/rules.ts, endOfDayEverywhere).
--   - a school whose renewal is active or past due: left open; the next renewal event sets its date.
-- Seats that already carry a date, and revoked seats, are left alone. Safe to run twice.
-- ============================================================

UPDATE public.plan_grants AS g
SET expires_at = ((s.free_until + 1)::timestamp AT TIME ZONE 'UTC') + interval '12 hours'
FROM public.schools AS s
WHERE g.source = 'school'
  AND g.source_ref = s.id::text
  AND g.expires_at IS NULL
  AND g.revoked_at IS NULL
  AND s.billing_status IN ('free_year', 'renewal_set', 'canceled');
