-- Rollback of 20261202030000_graded_release.sql. Run only with the code before it deployed: that code
-- reads hide_generated, which this migration left in place.
-- The reachable counts view goes back to counting every live practice question (as in
-- 20261129210000_skill72_reachable_counts.sql), so the old switch is again what keeps generated ones out.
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

drop function if exists public.servable(public.quiz_questions);
drop function if exists public.graded_generated_shown();
drop index if exists public.quiz_questions_graded_ready_idx;
drop index if exists public.quiz_questions_generated_family_idx;
drop index if exists public.quiz_questions_generated_held_idx;
drop index if exists public.quiz_questions_generated_live_idx;
delete from public.admin_switches where key in ('show_graded_generated', 'generate_on_demand');
alter table public.admin_switches drop constraint if exists admin_switches_key_check;
alter table public.admin_switches
  add constraint admin_switches_key_check check (key in ('hide_generated'));
alter table public.quiz_questions drop constraint if exists quiz_questions_release_tier_check;
alter table public.quiz_questions drop column if exists release_tier;

notify pgrst, 'reload schema';
