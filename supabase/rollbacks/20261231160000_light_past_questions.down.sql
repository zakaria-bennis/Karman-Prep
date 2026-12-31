-- Rollback of 20261231160000_light_past_questions.sql. Deploy the code from before it first: the portal's
-- Mistake Log reads these functions.
drop function if exists public.past_question_copies(text, uuid[], uuid[]);
drop function if exists public.answered_stubs(public.quiz_runs);
drop function if exists public.answered_stubs(public.catalog_practice_sessions);

notify pgrst, 'reload schema';
