-- ============================================================
-- A practice a teacher starts in class and the whole class does at once (founder, 2026-12-30).
-- Additive only: three columns that are empty on every row there is, their checks, and two indexes.
--
-- It is shared work like any other (question_ids), so a student's run of it opens and counts the same
-- way. practice_started_at says it was started in class; it runs practice_minutes from then, or until
-- the teacher ends it (practice_ended_at). A class has one at a time: the index keeps two presses at
-- once from starting two.
--
-- The site as it was never writes these columns and never reads them. Rollback:
-- supabase/rollbacks/20261230210000_school_practices.down.sql
-- ============================================================

ALTER TABLE public.school_assignments
  ADD COLUMN IF NOT EXISTS practice_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS practice_minutes    smallint,
  ADD COLUMN IF NOT EXISTS practice_ended_at   timestamptz;

ALTER TABLE public.school_assignments
  DROP CONSTRAINT IF EXISTS school_assignments_practice_check;
ALTER TABLE public.school_assignments
  ADD CONSTRAINT school_assignments_practice_check CHECK (
    (practice_started_at IS NULL AND practice_minutes IS NULL AND practice_ended_at IS NULL)
    OR (
      practice_started_at IS NOT NULL
      AND practice_minutes IS NOT NULL
      AND practice_minutes BETWEEN 1 AND 120
      AND question_ids IS NOT NULL
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS school_assignments_one_practice
  ON public.school_assignments (class_id)
  WHERE practice_started_at IS NOT NULL AND practice_ended_at IS NULL AND cancelled_at IS NULL;

-- The runs of a class's work, found by the work: what the homework page counts its past practices by.
CREATE INDEX IF NOT EXISTS quiz_runs_scope_idx ON public.quiz_runs (scope, kind);

COMMENT ON COLUMN public.school_assignments.practice_started_at IS
  'When the teacher started it in class; null for homework.';
COMMENT ON COLUMN public.school_assignments.practice_minutes IS
  'How long the class has for it, from practice_started_at.';
COMMENT ON COLUMN public.school_assignments.practice_ended_at IS
  'When the teacher ended it, or its time was found to be up.';
