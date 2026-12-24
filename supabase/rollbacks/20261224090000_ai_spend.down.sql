-- Undo 20261224090000_ai_spend.sql. Turn QUESTION_ASK, QUESTION_REMIX and SESSION_MEMORY off first: without
-- the table the day's cap cannot be read, and every part that stops at it gives no answer.
drop function if exists public.add_ai_spend(date, text, text, integer, bigint, bigint, bigint, bigint);
drop table if exists public.ai_spend;
