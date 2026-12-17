-- Rollback of 20261216220000_plan_cancel_state_and_reasons.sql. Revert the app change first: the
-- webhook writes subscriptions.cancel_at_period_end and cancel_at, and the billing page reads them
-- and writes plan_cancellations, so the code from PR 406 fails every plan save without them. Code
-- from before PR 406 never names them, so after the revert this is safe at any time.
-- The reasons students gave for cancelling are lost with the table: export them first if wanted
-- (select * from public.plan_cancellations).
drop table if exists public.plan_cancellations;
alter table public.subscriptions
  drop column if exists cancel_at,
  drop column if exists cancel_at_period_end;
