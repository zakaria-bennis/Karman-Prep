-- The study plan, kept on the account (founder, 2026-12-22): the day it began, and each day's tasks as
-- they were given, so today's list never changes under the student and tomorrow's can be rebuilt from
-- what was done. The rules are in src/lib/study-plan/engine.ts; whether a skill set was done is read
-- from quiz_runs, so only a lesson's own "done" is written here.
--
-- Safe beside the code that is live before the next deploy: two new tables it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222060000_study_plan.down.sql

CREATE TABLE IF NOT EXISTS public.study_plans (
  user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  started_on date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.study_plan_days (
  user_id uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  day date NOT NULL,
  tasks jsonb NOT NULL CHECK (jsonb_typeof(tasks) = 'array' AND jsonb_array_length(tasks) <= 12),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);

-- the server reads and writes them for the signed-in student; no browser does
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plan_days ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.study_plans FROM anon, authenticated;
REVOKE ALL ON TABLE public.study_plan_days FROM anon, authenticated;
