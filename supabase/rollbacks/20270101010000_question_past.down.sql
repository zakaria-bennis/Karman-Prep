-- Undoes 20270101010000_question_past.sql, and comes LAST when going back to the code from before it. First give
-- the sets begun since their whole questions again (scripts/maintenance/whole-sets.ts, once before the older code is
-- published and once after): that needs questions_as_asked, and without it such a set can no longer be shown. Its
-- answers, scores and coins stay either way.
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
drop index if exists public.catalog_practice_sessions_student_id_idx;

notify pgrst, 'reload schema';
