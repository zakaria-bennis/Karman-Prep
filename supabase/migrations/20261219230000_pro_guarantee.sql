-- The Pro guarantee (founder, 2026-12-19; rules in src/lib/marketing/offer.ts PRO_GUARANTEE and
-- src/lib/pro-guarantee). Two new tables, nothing dropped or renamed: code that does not know them
-- (the commit live when this lands) is unaffected.
--
-- pro_guarantees: a Pro student's locked start. Saved once, by the server, the day an official SAT
-- score report ("before", score_reports) is accepted while the student pays for Pro. start_day is
-- Karman's calendar day (Central) and is day 1 of the window. lapsed_day is set when Pro is found not
-- active inside the window: a gap ends the guarantee. Only an admin's void (with a reason) removes a
-- start; a student has at most one live start.
--
-- pro_guarantee_claims: the claim a student sends with the final score report and their choice of
-- remedy. Saved only when the rules say it is owed (rules.ts, claimOf); `standing` keeps the counts
-- as they stood. An admin pays it or refuses it, and the reason is recorded. Once per student: at
-- most one claim that is not refused.
--
-- Rollback: drop table if exists public.pro_guarantee_claims; drop table if exists public.pro_guarantees;

create table if not exists public.pro_guarantees (
  id               uuid        primary key default gen_random_uuid(),
  student_clerk_id text        not null,
  start_score      int         not null check (start_score between 400 and 1600),
  start_report_id  uuid        not null references public.score_reports (id),
  start_day        date        not null,
  lapsed_day       date,
  voided_at        timestamptz,
  voided_by        text,
  void_reason      text,
  created_at       timestamptz not null default now(),
  check ((voided_at is null) = (void_reason is null))
);

create unique index if not exists pro_guarantees_live_student
  on public.pro_guarantees (student_clerk_id) where voided_at is null;
create index if not exists pro_guarantees_student on public.pro_guarantees (student_clerk_id);
create index if not exists pro_guarantees_report on public.pro_guarantees (start_report_id);

create table if not exists public.pro_guarantee_claims (
  id               uuid        primary key default gen_random_uuid(),
  guarantee_id     uuid        not null references public.pro_guarantees (id),
  student_clerk_id text        not null,
  final_report_id  uuid        not null references public.score_reports (id),
  final_score      int         not null check (final_score between 400 and 1600),
  remedy           text        not null check (remedy in ('refund', 'pro-months')),
  status           text        not null default 'submitted'
                               check (status in ('submitted', 'paid', 'refused')),
  -- the counts and dates as they stood when the claim was sent
  standing         jsonb       not null default '{}'::jsonb,
  -- a paid refund: what went back, and the Stripe refund it went back with
  amount_cents     int         check (amount_cents is null or amount_cents >= 0),
  reference        text,
  -- why it was refused, or a note on how it was paid
  reason           text,
  decided_by       text,
  decided_at       timestamptz,
  created_at       timestamptz not null default now(),
  check ((status = 'submitted') = (decided_at is null)),
  check (status <> 'refused' or reason is not null)
);

-- once per student: one claim waiting or paid
create unique index if not exists pro_guarantee_claims_one_per_student
  on public.pro_guarantee_claims (student_clerk_id) where status <> 'refused';
create index if not exists pro_guarantee_claims_status
  on public.pro_guarantee_claims (status, created_at desc);

-- Only the server (service role) reads or writes; no client policy at all.
alter table public.pro_guarantees enable row level security;
alter table public.pro_guarantee_claims enable row level security;
revoke all on table public.pro_guarantees from public, anon, authenticated;
revoke all on table public.pro_guarantee_claims from public, anon, authenticated;
