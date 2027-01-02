-- An answer kept of a timed round ends where its question is graded (2027-01-01).
--
-- A round open on two devices: one hands it in, and the other's last answer arrives while it is being graded.
-- save_run_picks said "saved" until the run was finished, but the answers had been read by then, so that one was
-- graded as left blank. Now a question that has its graded answer, or was handed in blank, keeps no more: what was
-- said to be saved stands before that, and the hand-in reads it once more (src/lib/assembler/section-answers.ts).
-- False when nothing sent could be kept.
--
-- Only the function changes. The app live before the next deploy asks it the same way, and its page already takes
-- a refusal as "this round is over".
-- Rollback: supabase/rollbacks/20270101050000_picks_end_at_grading.down.sql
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
  sent as (
    select o.id, o.form, x.question_id, x.answer, x.answered_at
      from jsonb_to_recordset(p_rows) as x(question_id uuid, answer text, answered_at timestamptz)
      cross join open_run o
     where not coalesce(o.form -> 'blank' ? x.question_id::text, false)
       and not exists (select 1 from public.quiz_run_responses q
                        where q.run_id = o.id and q.question_id = x.question_id)
  ),
  written as (
    insert into public.quiz_run_picks as k (run_id, question_id, answer, answered_at)
    select o.id, o.question_id, o.answer, least(o.answered_at, now())
      from sent o
     where exists (
             select 1
               from jsonb_array_elements(o.form -> 'sections') as s(value)
              where s.value -> 'questionIds' ? o.question_id::text
                 or s.value #> '{variants,easier}' ? o.question_id::text
                 or s.value #> '{variants,harder}' ? o.question_id::text)
    on conflict (run_id, question_id) do update
       set answer = excluded.answer, answered_at = excluded.answered_at
     where k.answered_at <= excluded.answered_at
    returning 1
  )
  -- the write above runs whole whether or not it is read here
  select exists (select 1 from sent);
$$;

revoke all on function public.save_run_picks(text, uuid, jsonb, integer)
  from public, anon, authenticated;
grant execute on function public.save_run_picks(text, uuid, jsonb, integer) to service_role;
