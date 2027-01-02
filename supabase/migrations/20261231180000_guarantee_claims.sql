-- The guarantee claims of the Cohort, Private 10 and Private 20 (the Pro guarantee has its own,
-- pro_guarantee_claims). A student sends one from Settings, Guarantee, with the final score report they
-- uploaded; it is saved only when the rules say it is owed (src/lib/guarantee/claim-rules.ts). `standing`
-- keeps the counts as they stood. An admin approves it, with what the family chose, or refuses it with the
-- reason. Once per student: at most one claim that is not refused.
--
-- Additive only: one new table. Safe beside the code that is live before the next deploy, which does not
-- know it.
-- Rollback: supabase/rollbacks/20261231180000_guarantee_claims.down.sql

create table if not exists public.guarantee_claims (
  id               uuid        primary key default gen_random_uuid(),
  student_clerk_id text        not null,
  plan_id          text        not null check (plan_id in ('cohort', 'private-10', 'private-20')),
  start_score      int         not null check (start_score between 400 and 1600),
  -- none from a start where the guarantee is only a higher score
  target           int         check (target between 400 and 1600),
  final_score      int         not null check (final_score between 400 and 1600),
  -- a deleted student's reports go; the money decision stays
  final_report_id  uuid        references public.score_reports (id) on delete set null,
  -- under half the target, half of it or more, or no higher score
  result           text        not null check (result in ('full', 'half', 'higher')),
  standing         jsonb       not null default '{}'::jsonb,
  status           text        not null default 'submitted'
                               check (status in ('submitted', 'approved', 'refused')),
  -- what the family chose, written when it is approved
  remedy           text        check (remedy in ('refund', 'free', 'pro-months')),
  reason           text,
  decided_by       text,
  decided_at       timestamptz,
  created_at       timestamptz not null default now(),
  check ((status = 'submitted') = (decided_at is null)),
  check (status <> 'refused' or reason is not null),
  check ((status = 'approved') = (remedy is not null))
);

create unique index if not exists guarantee_claims_one_per_student
  on public.guarantee_claims (student_clerk_id) where status <> 'refused';
create index if not exists guarantee_claims_student on public.guarantee_claims (student_clerk_id);
create index if not exists guarantee_claims_status
  on public.guarantee_claims (status, created_at desc);
create index if not exists guarantee_claims_report on public.guarantee_claims (final_report_id);

-- Only the server (service role) reads or writes; no client policy at all.
alter table public.guarantee_claims enable row level security;
revoke all on table public.guarantee_claims from public, anon, authenticated;
