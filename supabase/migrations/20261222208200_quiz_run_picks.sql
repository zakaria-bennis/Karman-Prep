-- A timed section's answers, kept as they are given (reliability A10, 2026-12-22).
--
-- A time trial's answers lived only in the browser until it was submitted: a closed tab or a dead
-- battery lost them all, and another device opened it empty. Each answer is now saved as it is given.
--
-- They are not graded and not counted, so they have a table of their own: quiz_run_responses holds
-- graded answers, and everything that reads it (levels, Progress, the Mistake Log, Free's count) takes
-- a row there as a finished answer. The submit reads this table, grades and writes them there.
--
-- save_run_picks checks and writes in one statement: the run is this student's, graded at its end,
-- open, not set aside, started (a time trial waits behind its placard first) and, for a time trial, in
-- its time plus the grace; each question is in the run. An answer given later is never replaced by an
-- older one from another device. Returns whether there was such a run.
--
-- Additive: the app live before the next deploy never reads or writes it.
-- Rollback: supabase/rollbacks/20261222208200_quiz_run_picks.down.sql
create table if not exists public.quiz_run_picks (
  run_id uuid not null references public.quiz_runs (id) on delete cascade,
  question_id uuid not null,
  -- null: picked, then cleared
  answer text check (answer is null or char_length(answer) <= 200),
  answered_at timestamptz not null,
  primary key (run_id, question_id)
);
alter table public.quiz_run_picks enable row level security;
revoke all on public.quiz_run_picks from public, anon, authenticated;
grant select, insert, update, delete on public.quiz_run_picks to service_role;

create or replace function public.save_run_picks(
  p_student text,
  p_run uuid,
  p_rows jsonb,
  p_grace_seconds integer
) returns boolean
language sql security invoker set search_path = '' as $$
  with open_run as (
    select r.id, r.form
      from public.quiz_runs r
     where r.id = p_run
       and r.student_id = p_student
       and r.completed_at is null
       and r.form ->> 'grading' = 'end'
       and not r.form ? 'waiting'
       and coalesce(r.scope, '') not like 'abandoned:%'
       and (r.kind <> 'time-trial'
            or r.form #>> '{sections,0,seconds}' is null
            or now() <= r.started_at
                 + make_interval(secs => (r.form #>> '{sections,0,seconds}')::int + p_grace_seconds))
  ),
  written as (
    insert into public.quiz_run_picks as k (run_id, question_id, answer, answered_at)
    select o.id, x.question_id, x.answer, least(x.answered_at, now())
      from jsonb_to_recordset(p_rows) as x(question_id uuid, answer text, answered_at timestamptz)
      join open_run o
        on exists (
             select 1
               from jsonb_array_elements(o.form -> 'sections') as s(value)
              where s.value -> 'questionIds' ? x.question_id::text
                 or s.value #> '{variants,easier}' ? x.question_id::text
                 or s.value #> '{variants,harder}' ? x.question_id::text)
    on conflict (run_id, question_id) do update
       set answer = excluded.answer, answered_at = excluded.answered_at
     where k.answered_at <= excluded.answered_at
    returning 1
  )
  -- the write above runs whole whether or not it is read here
  select exists (select 1 from open_run);
$$;

revoke all on function public.save_run_picks(text, uuid, jsonb, integer)
  from public, anon, authenticated;
grant execute on function public.save_run_picks(text, uuid, jsonb, integer) to service_role;
