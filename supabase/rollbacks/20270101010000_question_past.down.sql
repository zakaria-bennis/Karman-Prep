-- Undoes 20270101010000_question_past.sql. Publish the code from before it FIRST: a set started by the newer
-- code keeps only cards, which need questions_as_asked to be shown. Its answers, scores and coins stay.
-- question_past goes too: read it before, if a question was changed since.

drop trigger if exists keep_question_past on public.quiz_questions;
drop trigger if exists keep_question_past_gone on public.quiz_questions;
drop trigger if exists keep_question_past on public.answer_choices;
drop trigger if exists keep_question_past_gone on public.answer_choices;
drop function if exists public.keep_question_past();
drop function if exists public.run_with_question(uuid, text, uuid);
drop function if exists public.questions_as_asked(uuid[], timestamptz[]);
drop function if exists public.answered_cards(public.quiz_runs);
drop function if exists public.question_body(public.quiz_questions);
drop table if exists public.question_past;

notify pgrst, 'reload schema';
