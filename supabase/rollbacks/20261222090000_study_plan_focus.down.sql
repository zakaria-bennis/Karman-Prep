-- Undo 20261222090000_study_plan_focus.sql. Deploy the code that does not read it first.
ALTER TABLE public.study_plans DROP COLUMN IF EXISTS focus;
