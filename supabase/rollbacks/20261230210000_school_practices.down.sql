-- Undoes 20261230210000_school_practices.sql. A practice done in class would read as homework without its
-- columns, so those are taken off first; the students' answers stay theirs.

UPDATE public.school_assignments
SET cancelled_at = pg_catalog.now()
WHERE practice_started_at IS NOT NULL AND cancelled_at IS NULL;

DROP INDEX IF EXISTS public.quiz_runs_scope_idx;
DROP INDEX IF EXISTS public.school_assignments_one_practice;
ALTER TABLE public.school_assignments
  DROP CONSTRAINT IF EXISTS school_assignments_practice_check,
  DROP COLUMN IF EXISTS practice_ended_at,
  DROP COLUMN IF EXISTS practice_minutes,
  DROP COLUMN IF EXISTS practice_started_at;
