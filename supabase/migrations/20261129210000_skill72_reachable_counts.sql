-- The Library's question totals counted every live question, the hidden generated ones and level 7
-- included, so a Practice student saw "33,616 total math questions" (portal walk, 2026-11-29). This
-- view keeps only what a practice set can serve (live, publish ready, the practice pool, never an exam
-- question) and splits it by level, by generated or not, and by the Practice plan's fixed set, so the
-- portal can count exactly what this student can reach (src/lib/bank/skills72.ts, reachableCounts).
--
-- One row per skill (about 72), with the split in `cells`: a list of
-- {level, generated, practice_plan, questions}. One row per split would be about 2,000 rows, and the
-- API returns at most 1,000 to one read, so some skills would undercount.
--
-- It replaces skill72_live_counts. The old view is dropped in a later migration
-- (20261130400200_drop_skill72_live_counts.sql), because the site that is live reads it until the new
-- code is deployed.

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
