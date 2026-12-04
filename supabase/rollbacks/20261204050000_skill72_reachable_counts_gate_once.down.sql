-- Rollback of 20261204050000_skill72_reachable_counts_gate_once.sql: public.skill72_reachable_counts as
-- 20261202030000_graded_release.sql made it (the gate as public.servable(q), the switch read once a
-- row). Same columns, security_invoker and grants. Nothing was written.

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
      and public.servable(q)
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
