-- The Library's question totals counted every live question, the hidden generated ones and level 7
-- included, so a Practice student saw "33,616 total math questions" (portal walk, 2026-11-29). This
-- view keeps only what a practice set can serve (live, publish ready, the practice pool, never an exam
-- question) and splits it by level, by generated or not, and by the Practice plan's fixed set, so the
-- portal can count exactly what this student can reach (src/lib/bank/skills72.ts, reachableCounts).
-- It replaces skill72_live_counts, which nothing else read.

create or replace view public.skill72_reachable_counts
  with (security_invoker = true) as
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
  group by s.skill_id, q.difficulty_level, (q.origin = 'generated'), q.practice_plan;

revoke all on public.skill72_reachable_counts from anon, authenticated;

drop view if exists public.skill72_live_counts;
