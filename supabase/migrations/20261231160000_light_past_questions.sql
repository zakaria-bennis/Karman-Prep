-- The student portal sends a light list of past questions, and each question's words when they are looked at.
--
-- The Mistake Log read the whole frozen copy of every answered question (answered_snapshots, 20261204060000)
-- and sent it with every page of the portal: 6.5 MB for a student with 90 days of practice. The list itself
-- needs only which questions have a frozen copy and the skill each was asked under.
--
--   answered_stubs(row)   for a quiz run or a catalog practice session: the same entries as answered_snapshots,
--                         in the same order, each with only its question's id and its skill. PostgREST reads it
--                         as a computed column.
--   past_question_copies  the whole frozen copies of the named questions, from the named runs and sessions of one
--                         student. A question the student did not answer in that run is never returned.
--
-- Stable, security invoker, an empty search path; only the service role may call them. No table, column, index
-- or row is touched, so it takes no space, and the code that is live now does not use them. Safe to run twice.
-- Rollback: supabase/rollbacks/20261231160000_light_past_questions.down.sql

create or replace function public.answered_stubs(r public.quiz_runs)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'student', jsonb_build_object('id', e.x #>> '{student,id}'),
        'answer', '{}'::jsonb,
        'binding', jsonb_build_object('catalogSkillId', e.x #> '{binding,catalogSkillId}')
      ) order by e.o
    ), '[]'::jsonb)
  from jsonb_array_elements(
    case when jsonb_typeof(r.snapshots) = 'array' then r.snapshots else '[]'::jsonb end
  ) with ordinality as e(x, o)
  where e.x ? 'answer'
    and e.x #>> '{student,id}' in (
      select a.question_id::text from public.quiz_run_responses a where a.run_id = r.id
    );
$$;

create or replace function public.answered_stubs(r public.catalog_practice_sessions)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'student', jsonb_build_object('id', e.x #>> '{student,id}'),
        'answer', '{}'::jsonb,
        'binding', jsonb_build_object('catalogSkillId', e.x #> '{binding,catalogSkillId}')
      ) order by e.o
    ), '[]'::jsonb)
  from jsonb_array_elements(
    case when jsonb_typeof(r.snapshots) = 'array' then r.snapshots else '[]'::jsonb end
  ) with ordinality as e(x, o)
  where e.x ? 'answer'
    and e.x #>> '{student,id}' in (
      select a.question_id::text from public.catalog_practice_responses a where a.session_id = r.id
    );
$$;

create or replace function public.past_question_copies(
  p_student_id text,
  p_sittings uuid[],
  p_questions uuid[]
)
returns table (sitting_id uuid, copy jsonb)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.id, e.x
  from public.quiz_runs r
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(r.snapshots) = 'array' then r.snapshots else '[]'::jsonb end
  ) with ordinality as e(x, o)
  where r.student_id = p_student_id
    and r.id = any (p_sittings)
    and e.x ? 'answer'
    and e.x #>> '{student,id}' in (
      select a.question_id::text from public.quiz_run_responses a
      where a.run_id = r.id and a.question_id = any (p_questions)
    )
  union all
  select s.id, e.x
  from public.catalog_practice_sessions s
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(s.snapshots) = 'array' then s.snapshots else '[]'::jsonb end
  ) with ordinality as e(x, o)
  where s.student_id = p_student_id
    and s.id = any (p_sittings)
    and e.x ? 'answer'
    and e.x #>> '{student,id}' in (
      select a.question_id::text from public.catalog_practice_responses a
      where a.session_id = s.id and a.question_id = any (p_questions)
    );
$$;

-- revoke from public does not remove Supabase's default grants to anon and authenticated
revoke all on function public.answered_stubs(public.quiz_runs) from public;
revoke execute on function public.answered_stubs(public.quiz_runs) from anon, authenticated;
grant execute on function public.answered_stubs(public.quiz_runs) to service_role;
revoke all on function public.answered_stubs(public.catalog_practice_sessions) from public;
revoke execute on function public.answered_stubs(public.catalog_practice_sessions)
  from anon, authenticated;
grant execute on function public.answered_stubs(public.catalog_practice_sessions) to service_role;
revoke all on function public.past_question_copies(text, uuid[], uuid[]) from public;
revoke execute on function public.past_question_copies(text, uuid[], uuid[])
  from anon, authenticated;
grant execute on function public.past_question_copies(text, uuid[], uuid[]) to service_role;

comment on function public.answered_stubs(public.quiz_runs) is
  'Which answered questions the run kept a frozen copy of, and the skill of each. The Mistake Log''s list (src/lib/portal/mistakes.ts).';
comment on function public.answered_stubs(public.catalog_practice_sessions) is
  'Which answered questions the session kept a frozen copy of, and the skill of each. The Mistake Log''s list (src/lib/portal/mistakes.ts).';
comment on function public.past_question_copies(text, uuid[], uuid[]) is
  'The frozen copies of questions a student answered, from their own runs and sessions (src/lib/portal/past-questions.ts).';

notify pgrst, 'reload schema';
