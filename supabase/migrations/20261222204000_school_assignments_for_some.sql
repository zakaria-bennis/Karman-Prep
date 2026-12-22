-- School homework for a few students, not only a whole class (2026-12-22): a teacher can send a skill to
-- just the students who are stuck on it. NULL, as on every row written until now, is the whole class.
--
-- Safe beside the code that is live before the next deploy: one new column it neither reads nor writes,
-- NULL on every row it makes. No table rewrite. Row level security and grants on the table are unchanged.
-- Rollback: supabase/rollbacks/20261222204000_school_assignments_for_some.down.sql

ALTER TABLE public.school_assignments
  ADD COLUMN IF NOT EXISTS student_user_ids uuid[];

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'school_assignments_students_check'
  ) THEN
    ALTER TABLE public.school_assignments
      ADD CONSTRAINT school_assignments_students_check
      CHECK (student_user_ids IS NULL OR cardinality(student_user_ids) BETWEEN 1 AND 200);
  END IF;
END $$;

COMMENT ON COLUMN public.school_assignments.student_user_ids IS
  'The students this work is for (users.id), or NULL for the whole class, those who join later included.';
