-- Undo 20261222206000_question_remixes.sql. Turn QUESTION_REMIX off first. Every remix and every answer to
-- one goes with the tables; nothing else reads them.
DROP TABLE IF EXISTS public.question_remix_tries;
DROP TABLE IF EXISTS public.question_remixes;
