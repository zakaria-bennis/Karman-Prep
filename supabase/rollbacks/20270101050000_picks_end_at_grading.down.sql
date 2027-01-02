-- Undo 20270101050000_picks_end_at_grading.sql: save_run_picks as 20261222208200_quiz_run_picks.sql made it. No row
-- changes, and the code of either side works on it.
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
