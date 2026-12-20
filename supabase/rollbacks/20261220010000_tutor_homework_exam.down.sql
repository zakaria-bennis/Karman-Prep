-- Undo 20261220010000_tutor_homework_exam.sql. The exams tutors named are lost; the homework rows stay
-- as "the next full-length test".
DROP INDEX IF EXISTS public.tutor_homework_exam_pick_idx;
ALTER TABLE public.tutor_homework DROP CONSTRAINT IF EXISTS tutor_homework_exam_form_check;
ALTER TABLE public.tutor_homework DROP COLUMN IF EXISTS exam_form;
