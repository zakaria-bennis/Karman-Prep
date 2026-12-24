drop trigger if exists quiz_run_responses_owner on public.quiz_run_responses;
drop trigger if exists exam_responses_owner on public.exam_responses;
drop trigger if exists catalog_practice_responses_owner on public.catalog_practice_responses;
drop trigger if exists question_responses_owner on public.question_responses;
alter table public.quiz_run_responses drop column if exists student_id;
alter table public.exam_responses drop column if exists student_id;
alter table public.catalog_practice_responses drop column if exists student_id;
alter table public.question_responses drop column if exists student_id;
drop function if exists public.answer_owner();
