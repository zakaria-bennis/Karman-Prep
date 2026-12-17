-- The portal's first load: the Mistake Log reads only the frozen copies of the questions a student
-- answered, not every question a run kept (owner, 2026-12-04: the portal opens in 4 to 8 seconds live).
--
-- Each quiz run and catalog practice session keeps a frozen copy of every question it might ask
-- (`snapshots`: up to 400 for an endless run, about 4 KB each). The Mistake Log (src/lib/portal/
-- mistakes.ts) read `snapshots` whole for the newest 150 of each, on every portal load, and used only
-- the copies of answered questions. A real student with five runs pulled 1.9 MB for it from the live
-- database; it grew with every run.
--
-- answered_snapshots(row) is that row's `snapshots` with only the entries whose question the student
-- answered in it (by student.id, the key the Mistake Log looks them up by), in their stored order.
-- PostgREST reads it as a computed column: select=answered_snapshots. What the Mistake Log draws does
-- not change: every copy it used is still there, in the same order (answered-snapshots.pg.test.ts).
--
-- Stable, security invoker, an empty search path; only the service role may call either. No table,
-- column or row is touched. Safe to run twice.
-- Rollback: supabase/rollbacks/20261204060000_answered_snapshots.down.sql

create or replace function public.answered_snapshots(r public.quiz_runs)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(e.x order by e.o), '[]'::jsonb)
  from jsonb_array_elements(
    case when jsonb_typeof(r.snapshots) = 'array' then r.snapshots else '[]'::jsonb end
  ) with ordinality as e(x, o)
  where e.x -> 'student' ->> 'id' in (
    select a.question_id::text from public.quiz_run_responses a where a.run_id = r.id
  );
$$;

create or replace function public.answered_snapshots(r public.catalog_practice_sessions)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(e.x order by e.o), '[]'::jsonb)
  from jsonb_array_elements(
    case when jsonb_typeof(r.snapshots) = 'array' then r.snapshots else '[]'::jsonb end
  ) with ordinality as e(x, o)
  where e.x -> 'student' ->> 'id' in (
    select a.question_id::text from public.catalog_practice_responses a where a.session_id = r.id
  );
$$;

-- revoke from public does not remove Supabase's default grants to anon and authenticated
revoke all on function public.answered_snapshots(public.quiz_runs) from public;
revoke execute on function public.answered_snapshots(public.quiz_runs) from anon, authenticated;
grant execute on function public.answered_snapshots(public.quiz_runs) to service_role;
revoke all on function public.answered_snapshots(public.catalog_practice_sessions) from public;
revoke execute on function public.answered_snapshots(public.catalog_practice_sessions)
  from anon, authenticated;
grant execute on function public.answered_snapshots(public.catalog_practice_sessions) to service_role;

comment on function public.answered_snapshots(public.quiz_runs) is
  'The run''s frozen question copies, only those the student answered in it, in stored order. The Mistake Log''s read (src/lib/portal/mistakes.ts).';
comment on function public.answered_snapshots(public.catalog_practice_sessions) is
  'The session''s frozen question copies, only those the student answered in it, in stored order. The Mistake Log''s read (src/lib/portal/mistakes.ts).';

notify pgrst, 'reload schema';
