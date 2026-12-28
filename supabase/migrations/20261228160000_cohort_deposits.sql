-- A Cohort seat held with the deposit opens two weeks before its first class; paid in full, it opens at once
-- (founder, 2026-12-28). One row per deposit sold on these terms, by the checkout that paid it, which is also
-- the source_ref of the plan grant it wrote. The opening day is worked out from the class
-- (src/lib/plans/cohort-opening.ts). opens_at keeps it in step with a class that moves, until that moment comes;
-- it never changes after, so a seat that opened stays open. start_day is only for a cohort the site no longer
-- lists. A deposit with no row was sold before these terms and is open from the start.
--
-- Adds one table and changes nothing else. The code live before this neither reads nor writes it.
-- Rollback: supabase/rollbacks/20261228160000_cohort_deposits.down.sql

create table if not exists public.cohort_deposits (
  checkout_session_id text primary key,            -- the deposit's Stripe checkout
  program_id text,                                 -- its cohort in offer.ts, or 'undecided'
  cohort_id text,                                  -- the class it was bought for, when one was named
  start_day date,                                  -- that cohort's first class day when it was sold
  paid_at timestamptz not null default now(),
  paid_in_full_at timestamptz,                     -- when the last installment was paid
  opens_at timestamptz                             -- when the seat opens; null while no class day is known
);

create index if not exists cohort_deposits_paid_at on public.cohort_deposits (paid_at);

-- the server reads and writes it; no browser does
alter table public.cohort_deposits enable row level security;
revoke all on table public.cohort_deposits from anon, authenticated;
