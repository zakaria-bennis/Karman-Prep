-- A Cohort seat paid in full opens a month before its first class (founder, 2026-12-30: "A month before
-- class"); with the deposit it still opens two weeks before. Seats paid in full now have a row in
-- cohort_deposits too. This column says a seat was sold on these terms. A row without it is a deposit sold on
-- the terms of 2026-12-28, which opens at once when every installment is paid. A seat with no row is open from
-- the start, as it was sold.
--
-- Adds one column and changes no row. The code live before this neither reads nor writes it, so this runs
-- before the new code is deployed.
-- Rollback: supabase/rollbacks/20261230190000_cohort_full_opens.down.sql

alter table public.cohort_deposits
  add column if not exists full_month_before boolean not null default false;
