-- Graded generated questions, released only by the founder (2026-12-02): generated questions that
-- pass all three graders "can go live without me having to read them ... they're generated, so they
-- should be stored [apart and] by default be turned off until I actually turn them on myself."
--
-- 1. quiz_questions.release_tier: 'graded' marks a generated row that passed all three graders
--    (set only by the generation loader, scripts/generator/load-v2.ts). 'variant' is kept for number
--    variants, which stay out. Only a generated row can carry a tier.
-- 2. Two new admin switches, both off:
--      show_graded_generated  graded rows reach students while on. Flipped only by the admin.
--      generate_on_demand     serve-time generation (src/lib/generator/serve.ts). No control.
--    hide_generated stays in the table and its check for now: the code no longer reads it, but code
--    deployed before this change still does, and a missing row would read as "show everything".
--    Drop it in a later migration once this code is live.
-- 3. public.servable(quiz_questions): THE gate. A row may reach a student only when it is not
--    generated, or it is graded and show_graded_generated is on. An ungraded generated row is never
--    servable, whatever any switch says. Every student read filters on it (`servable=eq.true` through
--    PostgREST, src/lib/generator/gate.ts), and the reachable counts view uses it. It is a plain SQL
--    expression (stable, security invoker, no SET clause, no subquery) so Postgres inlines it; the
--    switch is read by graded_generated_shown(), only for graded rows. Only service_role may call
--    either; they read admin_switches as the caller.
-- 4. Indexes for the generated rows (see each).
--
-- No question row is changed. Additive; safe to run twice.
-- Rollback: supabase/rollbacks/20261202030000_graded_release.down.sql

alter table public.quiz_questions
  add column if not exists release_tier text;

-- Added NOT VALID, then validated: the check never holds a write lock while it reads the table.
alter table public.quiz_questions
  drop constraint if exists quiz_questions_release_tier_check;
alter table public.quiz_questions
  add constraint quiz_questions_release_tier_check
  check (release_tier is null or (release_tier in ('graded', 'variant') and origin = 'generated'))
  not valid;
alter table public.quiz_questions validate constraint quiz_questions_release_tier_check;

comment on column public.quiz_questions.release_tier is
  'Generated rows only. graded: passed all three graders, reaches students only while admin_switches.show_graded_generated is on. variant: stays out. Null on a generated row: never served.';

alter table public.admin_switches drop constraint if exists admin_switches_key_check;
alter table public.admin_switches
  add constraint admin_switches_key_check
  check (key in ('hide_generated', 'show_graded_generated', 'generate_on_demand'));

insert into public.admin_switches (key, on_value)
values ('show_graded_generated', false), ('generate_on_demand', false)
on conflict (key) do nothing;

comment on table public.admin_switches is
  'Sitewide admin switches. show_graded_generated: graded generated questions reach students while on. generate_on_demand: serve-time generation (off). hide_generated: no longer read; drop later.';

-- The switch, read by the gate. A missing row reads as off. Stable: read once per query where the
-- planner can, and only for graded rows (the gate checks origin and tier first).
create or replace function public.graded_generated_shown()
returns boolean
language sql
stable
security invoker
as $$
  select coalesce(
    (select s.on_value from public.admin_switches s where s.key = 'show_graded_generated'),
    false
  );
$$;

-- The gate. One plain expression with no subquery, so Postgres inlines it into every query.
create or replace function public.servable(q public.quiz_questions)
returns boolean
language sql
stable
security invoker
as $$
  select q.origin is distinct from 'generated'
    or (q.release_tier = 'graded' and public.graded_generated_shown());
$$;

-- revoke from public does not remove Supabase's default grants to anon and authenticated
revoke all on function public.servable(public.quiz_questions) from public;
revoke execute on function public.servable(public.quiz_questions) from anon, authenticated;
grant execute on function public.servable(public.quiz_questions) to service_role;
revoke all on function public.graded_generated_shown() from public;
revoke execute on function public.graded_generated_shown() from anon, authenticated;
grant execute on function public.graded_generated_shown() to service_role;

comment on function public.servable(public.quiz_questions) is
  'Whether a question may reach a student: not generated, or graded while show_graded_generated is on. Read through PostgREST as the computed column "servable".';

-- Indexes on generated rows.
-- a) The admin's release control: graded rows that would reach students (gradedReadyCount).
drop index if exists public.quiz_questions_graded_idx;
create index if not exists quiz_questions_graded_ready_idx
  on public.quiz_questions (release_tier, is_live, publish_status, pool)
  where origin = 'generated' and release_tier is not null;
-- b) The generation loader's cap check: stored rows of the given variant families, by level
--    (load-v2.ts: origin generated, generator->checks->>variant_family in (...)).
create index if not exists quiz_questions_generated_family_idx
  on public.quiz_questions (((generator -> 'checks') ->> 'variant_family'), difficulty_level)
  where origin = 'generated';
-- c) The loader's paged read of the held batch (origin generated, import_status needs_review,
--    order by id), and the backfill that reads the same rows.
create index if not exists quiz_questions_generated_held_idx
  on public.quiz_questions (id)
  where origin = 'generated' and import_status = 'needs_review';
-- d) The admin's generated counts and review lists (Review, Questions): live generated rows joined
--    from question_skills72 by id, counted by level and pool.
create index if not exists quiz_questions_generated_live_idx
  on public.quiz_questions (id) include (difficulty_level, pool, created_at)
  where origin = 'generated' and is_live;

-- The questions each student can reach behind the 72: through the same gate.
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
