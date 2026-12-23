drop index if exists public.quiz_run_responses_answered_brin;
drop function if exists public.answers_per_day(timestamptz, text);
drop function if exists public.visits_since(date, text);
