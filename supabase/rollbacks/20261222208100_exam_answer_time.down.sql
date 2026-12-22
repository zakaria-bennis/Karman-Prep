-- Undo 20261222208100_exam_answer_time.sql. Deploy the code from before it first: it reads and sends
-- answered_at. This puts back save_exam_answers as 20261222120000_exam_answer_path.sql wrote it.
create or replace function public.save_exam_answers(
  p_student text,
  p_sitting uuid,
  p_module text,
  p_rows jsonb,
  p_now timestamptz,
  p_grace_seconds integer
) returns jsonb
language sql security invoker set search_path = '' as $$
  with sitting as (
    select s.id, s.plan, s.completed_at
      from public.exam_sittings s
     where s.id = p_sitting and s.student_id = p_student
  ),
  open_module as (
    select m.value as part
      from sitting s
      cross join lateral jsonb_array_elements(s.plan -> 'modules') as m(value)
     where s.completed_at is null
       and m.value ->> 'key' = p_module
       and m.value ->> 'startedAt' is not null
       and m.value ->> 'endedAt' is null
       and p_now <= (m.value ->> 'startedAt')::timestamptz
                    + make_interval(secs => (m.value ->> 'seconds')::int + p_grace_seconds)
  ),
  written as (
    insert into public.exam_responses as r
      (sitting_id, module, position, question_id, answer, is_correct, trial, seconds, changes,
       flagged, path, updated_at)
    select p_sitting, p_module, x.position, x.question_id, x.answer, null, x.trial, x.seconds,
           x.changes, x.flagged, x.path, p_now
      from jsonb_to_recordset(p_rows) as x(position smallint, question_id uuid, answer text,
                                           trial boolean, seconds integer, changes smallint,
                                           flagged boolean, path jsonb)
      join open_module o on (o.part -> 'questionIds') ? x.question_id::text
    on conflict (sitting_id, question_id) do update
       set answer = excluded.answer,
           seconds = excluded.seconds,
           changes = excluded.changes,
           flagged = excluded.flagged,
           -- a save that carries no path never wipes one kept before
           path = coalesce(excluded.path, r.path),
           updated_at = excluded.updated_at
     where r.is_correct is null
    returning 1
  )
  select jsonb_build_object(
    'state', case
               when not exists (select 1 from sitting) then 'missing'
               when not exists (select 1 from open_module) then 'late'
               else 'saved'
             end,
    'saved', (select count(*) from written)
  );
$$;

revoke all on function public.save_exam_answers(text, uuid, text, jsonb, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.save_exam_answers(text, uuid, text, jsonb, timestamptz, integer)
  to service_role;

alter table public.exam_responses drop column if exists answered_at;
