-- A tutor names the exam a student takes next (founder, 2026-12-19: "the tutor needs to be able to
-- have an easy way to assign both exams and homework", for a whole class or for one student).
--
-- tutor_homework already has kind 'full_length_test' with no target: "the student's next full-length
-- test". exam_form names which one: exam_forms.form, the stored number, never the number shown
-- (src/lib/exams/placement.ts). The student's Exams page offers that exam next, ahead of the usual
-- order, and the row is marked completed when the student finishes that exam
-- (src/lib/exams/service.ts).
--
-- Safe beside the code that is live before the next deploy: a new column that code neither reads nor
-- writes, NULL on every row it makes.
-- Rollback: supabase/rollbacks/20261220010000_tutor_homework_exam.down.sql

ALTER TABLE public.tutor_homework
  ADD COLUMN IF NOT EXISTS exam_form smallint;

ALTER TABLE public.tutor_homework
  DROP CONSTRAINT IF EXISTS tutor_homework_exam_form_check;
ALTER TABLE public.tutor_homework
  ADD CONSTRAINT tutor_homework_exam_form_check
  CHECK (exam_form IS NULL OR (kind = 'full_length_test' AND exam_form BETWEEN 1 AND 98));

-- the open pick of one student, read each time their Exams page opens
CREATE INDEX IF NOT EXISTS tutor_homework_exam_pick_idx
  ON public.tutor_homework (student_user_id, created_at DESC)
  WHERE exam_form IS NOT NULL AND status = 'assigned';
