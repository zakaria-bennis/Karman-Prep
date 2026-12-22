-- Undo 20261222204000_school_assignments_for_some.sql. Work sent to a few students would then show to
-- the whole class, so it is taken off first.
UPDATE public.school_assignments SET cancelled_at = now()
  WHERE student_user_ids IS NOT NULL AND cancelled_at IS NULL;
ALTER TABLE public.school_assignments DROP CONSTRAINT IF EXISTS school_assignments_students_check;
ALTER TABLE public.school_assignments DROP COLUMN IF EXISTS student_user_ids;
