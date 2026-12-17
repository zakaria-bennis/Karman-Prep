-- Quiz starts: public.catalog_pool_rows reads the graded-release switch once a call, not once a row
-- (owner, 2026-12-04: "under 1 second from tapping Start to seeing question 1").
--
-- The gate, public.servable(q) (20261202030000_graded_release.sql), is inlined into the query, but the
-- switch it reads, public.graded_generated_shown(), holds a sub-select, so Postgres can never inline it:
-- it ran as a statement of its own for every generated question the gate looked at, servable or not.
-- On the local Docker database with the live bank's size (41,087 questions, 29,235 of them live
-- generated practice questions), one Daily 10 read (39 catalog skills, 15 each) called it 29,235
-- times and took 0.97 to 3.1 seconds; an endless start on the Math section (38 skills) 0.49 to 1.1.
--
-- The rule stays written once. It moves, word for word, into public.servable_given(q, shown), which
-- takes the switch as an argument:
--   q.origin is distinct from 'generated' or (q.release_tier = 'graded' and shown)
-- public.servable(q) becomes servable_given(q, public.graded_generated_shown()): the same rule, still
-- one plain expression with no sub-select, so it is still inlined wherever it is used (PostgREST's
-- "servable" column, the counts view). catalog_pool_rows calls
--   public.servable_given(q, (select public.graded_generated_shown()))
-- and a scalar sub-select is run once for the whole call (an InitPlan). Which questions pass does not
-- change, with the switch off or on: catalog-pool-rows.pg.test.ts checks it, for non-generated,
-- ungraded generated and graded generated rows alike.
--
-- Everything else in catalog_pool_rows is that of 20261204030000_catalog_pool_rows_gate_first.sql: the
-- window, the ranking, the signature, security invoker, stable, the empty search path, jit off, and
-- the grants (service_role only). No table, column or row is touched. Safe to run twice.
-- Rollback: supabase/rollbacks/20261204040000_catalog_pool_rows_gate_once.down.sql (servable as
-- 20261202030000 made it, catalog_pool_rows as 20261204030000 made it, servable_given dropped).

-- The gate's rule, given the switch. One plain expression with no sub-select, so Postgres inlines it.
create or replace function public.servable_given(q public.quiz_questions, shown boolean)
returns boolean
language sql
stable
security invoker
as $$
  select q.origin is distinct from 'generated'
    or (q.release_tier = 'graded' and shown);
$$;

-- The gate. Still one plain expression with no subquery, so Postgres inlines it into every query.
create or replace function public.servable(q public.quiz_questions)
returns boolean
language sql
stable
security invoker
as $$
  select public.servable_given(q, public.graded_generated_shown());
$$;

-- revoke from public does not remove Supabase's default grants to anon and authenticated
revoke all on function public.servable_given(public.quiz_questions, boolean) from public;
revoke execute on function public.servable_given(public.quiz_questions, boolean) from anon, authenticated;
grant execute on function public.servable_given(public.quiz_questions, boolean) to service_role;

comment on function public.servable_given(public.quiz_questions, boolean) is
  'The gate''s rule given the show_graded_generated switch: not generated, or graded while shown. public.servable(q) passes the switch; catalog_pool_rows reads it once a call.';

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
set jit = off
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
              and public.servable_given(q, (select public.graded_generated_shown()))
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
              and public.servable_given(q, (select public.graded_generated_shown()))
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
    cross join lateral (
      select s.question_id from public.question_skills72 s where s.skill_id::text = g.id offset 0
    ) s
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
              and public.servable_given(q, (select public.graded_generated_shown()))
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
              and public.servable_given(q, (select public.graded_generated_shown()))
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
    cross join lateral (
      select e.question_id
      from public.answer_key_entries e
      where (
          e.raw_model_response -> 'approved_tags' ->> 'catalog_skill_id' = g.id
          or e.raw_model_response -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id' = g.id
        )
        and e.question_id is not null
      offset 0
    ) e
    where g.kind = 'catalog' and p_per_group is null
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
  -- the gate first, from the practice gate index alone (id, level, origin, release tier, Practice
  -- plan): an unservable question (about three in four of a skill's tagged rows) never has its
  -- evidence read
  gated as (
    select c.group_id, c.kind, c.question_id, c.pos, q.difficulty_level
    from cand c
    cross join lateral (
      select q.difficulty_level
      from public.quiz_questions q
      where q.id = c.question_id
        and q.is_live
        and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
        and q.pool = 'practice'
        and public.servable_given(q, (select public.graded_generated_shown()))
        and (not p_practice_set or q.practice_plan)
        and q.difficulty_level between p_min and p_max
      offset 0
    ) q
  ),
  -- every key row of each gated question, with the catalog skill(s) it tags; the evidence is read
  -- (detoasted) once a row, into its slim form, and everything after reads the slim form
  keyed as (
    select
      c.group_id,
      c.question_id,
      c.pos,
      c.difficulty_level,
      cs.id as skill_id,
      cs.subject,
      cs.domain,
      cs.clusters,
      k.total,
      k.ev,
      count(*) over (partition by c.group_id, c.question_id, cs.id) as skill_rows
    from gated c
    cross join lateral (
      select
        s.ev,
        s.ev -> 'approved_tags' ->> 'catalog_skill_id' as a,
        s.ev -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id' as b,
        count(*) over () as total
      from public.answer_key_entries e
      -- public.catalog_admission_evidence written out here: a call to it is a function call a key row
      -- with its own search_path switch (it has a SET clause, so it is never inlined)
      cross join lateral (
        select
          case
            when jsonb_typeof(x.r) = 'object' then (
              select coalesce(
                jsonb_object_agg(
                  t.key,
                  case
                    when t.key = 'evidence' and jsonb_typeof(t.value) = 'object' then (
                      select coalesce(jsonb_object_agg(i.key, i.value), '{}'::jsonb)
                      from jsonb_each(t.value) as i
                      where i.key = any (array[
                        'approved_tags', 'question_id', 'stable_question_id', 'B_package_sha256',
                        'B_student_sha256', 'D_original_record', 'independent_D_record',
                        'independent_D_review_sha256', 'D_classification_record',
                        'D_classification_sha256', 'student_publication_allowed', 'numeric_answer_set'
                      ])
                    )
                    else t.value
                  end
                ),
                '{}'::jsonb
              )
              from jsonb_each(x.r) as t
              where t.key = any (array[
                'kind', 'evidence', 'generated_key_artifact_sha256',
                'approved_tags', 'question_id', 'stable_question_id', 'B_package_sha256',
                'B_student_sha256', 'D_original_record', 'independent_D_record',
                'independent_D_review_sha256', 'D_classification_record', 'D_classification_sha256',
                'student_publication_allowed', 'numeric_answer_set'
              ])
            )
            else x.r
          end as ev
        from (select e.raw_model_response as r) as x
        offset 0
      ) s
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
      k.ev,
      k.difficulty_level
    from keyed k
    cross join lateral (
      select q.subject::text as subject, q.domain, q.topic_cluster
      from public.quiz_questions q
      where q.id = k.question_id
      offset 0
    ) q
    where k.skill_rows = 1
      and (not p_single_key or k.total = 1)
      and (
        case
          when k.ev ->> 'kind' = 'independently_confirmed_generated' then k.ev -> 'evidence'
          else k.ev
        end
      ) -> 'student_publication_allowed' = 'true'::jsonb
      and q.subject = k.subject
      and q.domain = k.domain
      and q.topic_cluster = any (k.clusters)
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
        'evidence', p.ev,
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
  cross join lateral (
    select q.* from public.quiz_questions q where q.id = p.question_id offset 0
  ) q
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
  'One read of practice questions with their admission evidence (src/lib/supabase/queries/catalog-pool-rows.ts). Same filters as the pool reader, the gate first; the seal and reviewed tags are still checked in TypeScript. Service role only; writes nothing.';

notify pgrst, 'reload schema';
