-- Every answer says whose it is. Before, a student's answers were found by reading everyone's answers and
-- looking up each one's quiz: with 3,000 students that was 3 to 4 seconds of database work on every visit to
-- the portal (measured 2026-12-23 on a made-up copy). With the student on the row and an index, only that
-- student's answers are read. The database fills the column itself, from the quiz or exam the answer is in, so
-- no code has to remember it.

create or replace function public.answer_owner() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- the arguments: the table the answer belongs to, and the column that points at it
  execute format('select student_id from public.%I where id = ($1).%I', tg_argv[0], tg_argv[1])
    into new.student_id using new;
  return new;
end;
$$;
revoke all on function public.answer_owner() from public, anon, authenticated;

alter table public.quiz_run_responses add column if not exists student_id text;
alter table public.exam_responses add column if not exists student_id text;
alter table public.catalog_practice_responses add column if not exists student_id text;
alter table public.question_responses add column if not exists student_id text;

create or replace trigger quiz_run_responses_owner before insert on public.quiz_run_responses
  for each row execute function public.answer_owner('quiz_runs', 'run_id');
create or replace trigger exam_responses_owner before insert on public.exam_responses
  for each row execute function public.answer_owner('exam_sittings', 'sitting_id');
create or replace trigger catalog_practice_responses_owner before insert on public.catalog_practice_responses
  for each row execute function public.answer_owner('catalog_practice_sessions', 'session_id');
create or replace trigger question_responses_owner before insert on public.question_responses
  for each row execute function public.answer_owner('quiz_attempts', 'attempt_id');

update public.quiz_run_responses a set student_id = p.student_id
  from public.quiz_runs p where p.id = a.run_id and a.student_id is null;
update public.exam_responses a set student_id = p.student_id
  from public.exam_sittings p where p.id = a.sitting_id and a.student_id is null;
update public.catalog_practice_responses a set student_id = p.student_id
  from public.catalog_practice_sessions p where p.id = a.session_id and a.student_id is null;
update public.question_responses a set student_id = p.student_id
  from public.quiz_attempts p where p.id = a.attempt_id and a.student_id is null;

alter table public.quiz_run_responses alter column student_id set not null;
alter table public.exam_responses alter column student_id set not null;
alter table public.catalog_practice_responses alter column student_id set not null;
alter table public.question_responses alter column student_id set not null;

create index if not exists quiz_run_responses_student_idx
  on public.quiz_run_responses (student_id, answered_at desc);
create index if not exists exam_responses_student_idx on public.exam_responses (student_id);
create index if not exists catalog_practice_responses_student_idx
  on public.catalog_practice_responses (student_id);
create index if not exists question_responses_student_idx on public.question_responses (student_id);
