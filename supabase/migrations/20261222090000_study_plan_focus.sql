-- The study plan's focus skills for the week, picked each Sunday and shown to the student (founder,
-- 2026-12-22): { week: the Sunday it began, skills: [ids of the 72] }. src/lib/study-plan/store.ts.
--
-- Safe beside the code that is live before the next deploy: one new column it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222090000_study_plan_focus.down.sql

ALTER TABLE public.study_plans
  ADD COLUMN IF NOT EXISTS focus jsonb
  CHECK (focus IS NULL OR jsonb_typeof(focus) = 'object');
