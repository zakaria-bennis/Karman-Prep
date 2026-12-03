-- The founder's review of generated questions (admin portal, 2026-11-30). He has said he must see
-- every generated question before a student does; each decision he makes in the review queue
-- (/admin/bank/review) is kept here, one row per question, latest decision wins.
--
-- This table changes nothing a student sees. The admin switch hide_generated (admin_switches) stays
-- the only thing that controls whether generated questions reach students. Nothing here writes to
-- quiz_questions or its tags.
--
-- Additive and safe to run twice. Service role only (no policies): the admin portal reads and writes
-- it on the server after checking the real admin role.

create table if not exists public.generated_question_reviews (
  question_id uuid primary key references public.quiz_questions (id) on delete cascade,
  verdict text not null check (verdict in ('approved', 'rejected', 'needs_fixing')),
  note text check (note is null or char_length(note) <= 2000),
  -- the skill and level the question was reviewed under, so progress per skill is one cheap read
  skill_id text,
  level smallint check (level is null or level between 1 and 7),
  reviewed_by uuid references public.users (id) on delete set null,
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists generated_question_reviews_skill_idx
  on public.generated_question_reviews (skill_id, verdict);

create index if not exists generated_question_reviews_verdict_idx
  on public.generated_question_reviews (verdict, reviewed_at desc);

alter table public.generated_question_reviews enable row level security;

comment on table public.generated_question_reviews is
  'Admin review decisions on generated questions. Does not control visibility: admin_switches.hide_generated does.';
