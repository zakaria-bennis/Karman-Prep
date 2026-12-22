-- The answer a student gave last is the one an exam keeps, whichever device sends it (reliability A9,
-- 2026-12-22).
--
-- A screen saves every answer it holds, so a tab left open on one device, or reloaded, could put its
-- older answers back over newer ones given on another. Each answer now carries the moment the student
-- gave it (answered_at, on the server's clock), and a save never replaces an answer given later.
--
-- Additive, and safe beside the code live before the next deploy: its saves send no answered_at, which
-- counts as now, so they write as they do today.
-- Rollback: supabase/rollbacks/20261222208100_exam_answer_time.down.sql
alter table public.exam_responses add column if not exists answered_at timestamptz;

-- As 20261222120000_exam_answer_path.sql, with the time each answer was given.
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
       flagged, path, answered_at, updated_at)
    select p_sitting, p_module, x.position, x.question_id, x.answer, null, x.trial, x.seconds,
           x.changes, x.flagged, x.path,
           -- not sent (older code): now. Sent empty (never answered on that device): no time at all
           case when not e.value ? 'answered_at' then p_now
                when x.answered_at is not null then least(x.answered_at, p_now) end,
           p_now
      from jsonb_array_elements(p_rows) as e(value)
      cross join lateral jsonb_to_record(e.value) as x(position smallint, question_id uuid,
                                           answer text, trial boolean, seconds integer,
                                           changes smallint, flagged boolean, path jsonb,
                                           answered_at timestamptz)
      join open_module o on (o.part -> 'questionIds') ? x.question_id::text
    on conflict (sitting_id, question_id) do update
       -- an answer given later (on another device) stays, with its own count of changes and its path
       set answer = case when r.answered_at > coalesce(excluded.answered_at, '-infinity')
                         then r.answer else excluded.answer end,
           changes = case when r.answered_at > coalesce(excluded.answered_at, '-infinity')
                          then r.changes else excluded.changes end,
           answered_at = greatest(r.answered_at, excluded.answered_at),
           -- time worked only grows: a device that saw less of it takes none away
           seconds = greatest(r.seconds, excluded.seconds),
           flagged = excluded.flagged,
           -- a save that carries no path never wipes one kept before
           path = case when r.answered_at > coalesce(excluded.answered_at, '-infinity')
                       then coalesce(r.path, excluded.path) else coalesce(excluded.path, r.path) end,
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
