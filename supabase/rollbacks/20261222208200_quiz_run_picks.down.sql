-- Undo 20261222208200_quiz_run_picks.sql. Deploy the code from before it first: a timed section saves
-- and reads its answers here. Only answers of sections not yet submitted are lost.
drop function if exists public.save_run_picks(text, uuid, jsonb, integer);
drop table if exists public.quiz_run_picks;
