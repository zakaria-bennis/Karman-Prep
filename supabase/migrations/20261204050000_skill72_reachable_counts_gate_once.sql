-- The portal's first load: public.skill72_reachable_counts reads the graded-release switch once a
-- query, not once a row (owner, 2026-12-04: the portal opens in 4 to 8 seconds live).
--
-- The view (20261202030000_graded_release.sql) counts every live practice question behind the 72
-- through the gate, public.servable(q). servable is inlined, but the switch it reads,
-- public.graded_generated_shown(), holds a sub-select, so Postgres runs it once for every generated
-- row it counts, servable or not. From this Mac to the live database a cold portal load spent 3.6
-- seconds on this one view.
--
-- Depends on 20261204040000_catalog_pool_rows_gate_once.sql, which writes the gate's rule once, in
-- public.servable_given(q, shown), and makes servable(q) call it. The view now passes the switch
-- through a scalar sub-select, which Postgres runs once for the whole query (an InitPlan):
--   public.servable_given(q, (select public.graded_generated_shown()))
-- The same rule, word for word: the counts do not change, with the switch off or on
-- (skill72-reachable-counts.pg.test.ts holds every cell to the old view both ways).
--
-- Everything else is the view as 20261202030000 made it: the columns, security_invoker, the grouping,
-- and its grants (anon and authenticated stay refused). No table, column or row is touched. Safe to
-- run twice.
-- Rollback: supabase/rollbacks/20261204050000_skill72_reachable_counts_gate_once.down.sql

create or replace view public.skill72_reachable_counts
  with (security_invoker = true) as
  with split as (
    select
      s.skill_id::text as skill_id,
      q.difficulty_level::integer as level,
      (q.origin = 'generated') as generated,
      q.practice_plan as practice_plan,
      count(*)::integer as questions
    from public.question_skills72 s
    join public.quiz_questions q on q.id = s.question_id
    where q.is_live
      and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
      and q.pool = 'practice'
      and public.servable_given(q, (select public.graded_generated_shown()))
    group by s.skill_id, q.difficulty_level, (q.origin = 'generated'), q.practice_plan
  )
  select
    skill_id,
    jsonb_agg(
      jsonb_build_object(
        'level', level,
        'generated', generated,
        'practice_plan', practice_plan,
        'questions', questions
      )
      order by level, generated, practice_plan
    ) as cells
  from split
  group by skill_id;

revoke all on public.skill72_reachable_counts from anon, authenticated;

notify pgrst, 'reload schema';
