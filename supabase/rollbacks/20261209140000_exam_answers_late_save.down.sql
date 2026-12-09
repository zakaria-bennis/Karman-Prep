-- Rollback of 20261209140000_exam_answers_late_save.sql. Revert the app change first: the code that
-- calls save_exam_answers fails every exam save without it. Code from before that change never
-- calls it, so after the revert this drop is safe at any time.
drop function if exists public.save_exam_answers(text, uuid, text, jsonb, timestamptz, integer);
