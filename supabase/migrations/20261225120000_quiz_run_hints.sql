-- How many hints were opened on each question of a run (three hints, 2026-12-25).
--
-- Until now only the browser knew that a hint was opened: a reload before the answer forgot it, and the
-- answer then counted as one the student has. The server now notes each opening, so the answer is saved as
-- given with a hint whatever happens to the page, and the hints are still open after a reload.
--
-- {"<question id>": 2}. Additive: the app live before the next deploy never reads or writes it.
-- Rollback: supabase/rollbacks/20261225120000_quiz_run_hints.down.sql
alter table public.quiz_runs
  add column if not exists hints_taken jsonb not null default '{}'::jsonb;

-- One statement, so two quick presses cannot lose one: a count only ever goes up, and only on an open run
-- that belongs to this student. Returns whether there was such a run.
create or replace function public.note_hint_taken(
  p_student text,
  p_run uuid,
  p_question uuid,
  p_count integer
) returns boolean
language sql security invoker set search_path = '' as $$
  with noted as (
    update public.quiz_runs r
       set hints_taken = r.hints_taken || jsonb_build_object(
             p_question::text,
             greatest(coalesce((r.hints_taken ->> p_question::text)::integer, 0), least(p_count, 3)))
     where r.id = p_run
       and r.student_id = p_student
       and r.completed_at is null
    returning 1
  )
  select exists (select 1 from noted);
$$;

revoke all on function public.note_hint_taken(text, uuid, uuid, integer)
  from public, anon, authenticated;
grant execute on function public.note_hint_taken(text, uuid, uuid, integer) to service_role;
