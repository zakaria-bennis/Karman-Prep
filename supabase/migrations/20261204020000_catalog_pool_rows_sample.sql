-- A fair sample from public.catalog_pool_rows (20261204010000_catalog_pool_rows.sql). That definition
-- read both halves of a group's window every time: the questions from the random start p_from, and the
-- skill's LOWEST ids (the wrap half), then ranked them by question id, so the lowest ids of every skill
-- won at every level whatever the start. Every caller that passes no student (Daily 10, the time-trial
-- modules, spaced reviews, review sets) got the same questions in every skill, every time.
--
-- Now, as the TypeScript sampler before it did (src/lib/play/server/pool72.ts sampleSkill and
-- src/lib/assembler/bank.ts sampleCatalogSkill): a window is the first p_scan questions from p_from,
-- wrapping round to the lowest ids only when the skill runs out above it; each question carries its
-- place in that window, and the ranking orders by that place, never by id. Never-answered by p_student
-- first and the spread over levels are as before.
--
-- Everything else is unchanged: the filters, the signature, security invoker, stable, the empty search
-- path, and the grants (service_role only). No table, column or row is touched. Safe to run twice.
-- Rollback: supabase/rollbacks/20261204020000_catalog_pool_rows_sample.down.sql

create or replace function public.catalog_pool_rows(
  p_catalog jsonb,
  p_groups jsonb default null,
  p_only_ids uuid[] default null,
  p_min integer default 1,
  p_max integer default 7,
  p_practice_set boolean default false,
  p_per_group integer default null,
  p_from uuid default null,
  p_scan integer default null,
  p_single_key boolean default false,
  p_student text default null
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with catalog as (
    select c.id, c.subject, c.domain, c.clusters
    from jsonb_to_recordset(coalesce(p_catalog, '[]'::jsonb))
      as c(id text, subject text, domain text, clusters text[])
  ),
  grp as (
    select g.id, g.kind
    from jsonb_to_recordset(coalesce(p_groups, '[]'::jsonb)) as g(id text, kind text)
  ),
  opts as (
    select
      coalesce(p_from, '80000000-0000-4000-8000-000000000000'::uuid) as at,
      greatest(1, coalesce(p_scan, 3 * p_per_group, 1)) as scan
  ),
  -- a 72-skill's window: live, servable practice questions only, so the window is never spent on rows
  -- the gate would drop
  tag_window as (
    select g.id as group_id, 'tag72'::text as kind, w.question_id, w.pos
    from grp g
    cross join opts o
    cross join lateral (
      select h.question_id, h.pos
      from (
        select a.question_id, row_number() over (order by a.half, a.question_id) as pos
        from (
          (
            select s.question_id, 0 as half
            from public.question_skills72 s
            join public.quiz_questions q on q.id = s.question_id
            where s.skill_id::text = g.id
              and s.question_id >= o.at
              and q.is_live
              and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
              and q.pool = 'practice'
              and public.servable(q)
              and (not p_practice_set or q.practice_plan)
              and q.difficulty_level between p_min and p_max
            order by s.question_id
            limit o.scan
          )
          union all
          (
            select s.question_id, 1 as half
            from public.question_skills72 s
            join public.quiz_questions q on q.id = s.question_id
            where s.skill_id::text = g.id
              and s.question_id < o.at
              and q.is_live
              and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
              and q.pool = 'practice'
              and public.servable(q)
              and (not p_practice_set or q.practice_plan)
              and q.difficulty_level between p_min and p_max
            order by s.question_id
            limit o.scan
          )
        ) a
      ) h
      -- the window: the first p_scan from p_from, the lowest ids only when the skill runs out above it
      where h.pos <= o.scan
    ) w
    where g.kind = 'tag72' and p_per_group is not null
  ),
  tag_all as (
    select g.id as group_id, 'tag72'::text as kind, s.question_id, null::bigint as pos
    from grp g
    join public.question_skills72 s on s.skill_id::text = g.id
    where g.kind = 'tag72' and p_per_group is null
  ),
  -- a catalog skill's window, by its answer keys' tags (the two expression indexes of
  -- 20261122010100_answer_key_skill_index.sql)
  key_window as (
    select g.id as group_id, 'catalog'::text as kind, w.question_id, w.pos
    from grp g
    cross join opts o
    cross join lateral (
      select h.question_id, h.pos
      from (
        select a.question_id, row_number() over (order by a.half, a.question_id) as pos
        from (
          (
            select e.question_id, 0 as half
            from public.answer_key_entries e
            join public.quiz_questions q on q.id = e.question_id
            where (
                e.raw_model_response -> 'approved_tags' ->> 'catalog_skill_id' = g.id
                or e.raw_model_response -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id' = g.id
              )
              and e.question_id >= o.at
              and q.is_live
              and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
              and q.pool = 'practice'
              and public.servable(q)
              and (not p_practice_set or q.practice_plan)
              and q.difficulty_level between p_min and p_max
            order by e.question_id
            limit o.scan
          )
          union all
          (
            select e.question_id, 1 as half
            from public.answer_key_entries e
            join public.quiz_questions q on q.id = e.question_id
            where (
                e.raw_model_response -> 'approved_tags' ->> 'catalog_skill_id' = g.id
                or e.raw_model_response -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id' = g.id
              )
              and e.question_id < o.at
              and q.is_live
              and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
              and q.pool = 'practice'
              and public.servable(q)
              and (not p_practice_set or q.practice_plan)
              and q.difficulty_level between p_min and p_max
            order by e.question_id
            limit o.scan
          )
        ) a
      ) h
      -- the window: the first p_scan from p_from, the lowest ids only when the skill runs out above it
      where h.pos <= o.scan
    ) w
    where g.kind = 'catalog' and p_per_group is not null
  ),
  key_all as (
    select g.id as group_id, 'catalog'::text as kind, e.question_id, null::bigint as pos
    from grp g
    join public.answer_key_entries e
      on e.raw_model_response -> 'approved_tags' ->> 'catalog_skill_id' = g.id
      or e.raw_model_response -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id' = g.id
    where g.kind = 'catalog' and p_per_group is null and e.question_id is not null
  ),
  id_list as (
    select null::text as group_id, 'ids'::text as kind, i.question_id, null::bigint as pos
    from unnest(p_only_ids) as i(question_id)
    where p_only_ids is not null
  ),
  -- a question with two key rows for the skill is in a catalog window twice: its first place counts
  cand as (
    select x.group_id, x.kind, x.question_id, min(x.pos) as pos
    from (
      select * from tag_window
      union all select * from tag_all
      union all select * from key_window
      union all select * from key_all
      union all select * from id_list
    ) x
    where x.question_id is not null
    group by x.group_id, x.kind, x.question_id
  ),
  -- every key row of each question, with the catalog skill(s) it tags
  keyed as (
    select
      c.group_id,
      c.question_id,
      c.pos,
      cs.id as skill_id,
      k.total,
      k.r,
      count(*) over (partition by c.group_id, c.question_id, cs.id) as skill_rows
    from cand c
    cross join lateral (
      select
        e.raw_model_response as r,
        e.raw_model_response -> 'approved_tags' ->> 'catalog_skill_id' as a,
        e.raw_model_response -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id' as b,
        count(*) over () as total
      from public.answer_key_entries e
      where e.question_id = c.question_id
    ) k
    join catalog cs on cs.id = k.a or cs.id = k.b
    where c.kind <> 'catalog' or cs.id = c.group_id
  ),
  admitted as (
    select
      coalesce(k.group_id, k.skill_id) as group_id,
      k.skill_id,
      k.question_id,
      k.pos,
      k.total,
      k.r,
      q.difficulty_level
    from keyed k
    join catalog cs on cs.id = k.skill_id
    join public.quiz_questions q on q.id = k.question_id
    where k.skill_rows = 1
      and (not p_single_key or k.total = 1)
      and (
        case
          when k.r ->> 'kind' = 'independently_confirmed_generated' then k.r -> 'evidence'
          else k.r
        end
      ) -> 'student_publication_allowed' = 'true'::jsonb
      and q.is_live
      and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
      and q.pool = 'practice'
      and public.servable(q)
      and (not p_practice_set or q.practice_plan)
      and q.difficulty_level between p_min and p_max
      and q.subject::text = cs.subject
      and q.domain = cs.domain
      and q.topic_cluster = any (cs.clusters)
  ),
  answered as (
    select distinct rr.question_id
    from public.quiz_runs ru
    join public.quiz_run_responses rr on rr.run_id = ru.id
    where p_student is not null and ru.student_id = p_student
  ),
  ranked as (
    select
      a.*,
      row_number() over (
        partition by a.group_id, a.difficulty_level
        order by (n.question_id is not null), a.pos, a.question_id
      ) as level_rank
    from admitted a
    left join answered n on n.question_id = a.question_id
  ),
  picked as (
    select
      r.*,
      row_number() over (
        partition by r.group_id
        order by r.level_rank, r.difficulty_level, r.pos, r.question_id
      ) as place
    from ranked r
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'group_id', p.group_id,
        'skill_id', p.skill_id,
        'key_rows', p.total,
        'evidence', public.catalog_admission_evidence(p.r),
        'question', (to_jsonb(q) - array[
          'grader_votes', 'figure_quality', 'question_bbox', 'source_regions', 'explanation_v2',
          'calculator_sources', 'figure_extraction_model'
        ]) || jsonb_build_object(
          'answer_choices',
          coalesce(
            (
              select jsonb_agg(to_jsonb(ac) order by ac.letter, ac.id)
              from public.answer_choices ac
              where ac.question_id = q.id
            ),
            '[]'::jsonb
          )
        )
      )
      order by p.group_id, p.skill_id, p.question_id
    ),
    '[]'::jsonb
  )
  from picked p
  join public.quiz_questions q on q.id = p.question_id
  where p_per_group is null or p.place <= p_per_group;
$$;

revoke all on function public.catalog_pool_rows(
  jsonb, jsonb, uuid[], integer, integer, boolean, integer, uuid, integer, boolean, text
) from public;
revoke execute on function public.catalog_pool_rows(
  jsonb, jsonb, uuid[], integer, integer, boolean, integer, uuid, integer, boolean, text
) from anon, authenticated;
grant execute on function public.catalog_pool_rows(
  jsonb, jsonb, uuid[], integer, integer, boolean, integer, uuid, integer, boolean, text
) to service_role;

comment on function public.catalog_pool_rows(
  jsonb, jsonb, uuid[], integer, integer, boolean, integer, uuid, integer, boolean, text
) is
  'One read of practice questions with their admission evidence (src/lib/supabase/queries/catalog-pool-rows.ts). Same filters as the pool reader; the seal and reviewed tags are still checked in TypeScript. Service role only; writes nothing.';

notify pgrst, 'reload schema';
