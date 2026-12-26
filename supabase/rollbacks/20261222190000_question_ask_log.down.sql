-- Undo 20261222190000_question_ask_log.sql. Turn the tutor off at /admin/ai first: without the table every
-- question is refused.
DROP TABLE IF EXISTS public.question_ask_log;
