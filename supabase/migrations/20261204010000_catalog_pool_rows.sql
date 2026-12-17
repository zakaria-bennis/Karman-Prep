-- Sub-second quiz starts (owner, 2026-12-03: "I need sub second quiz and question launches on all modes
-- and skills"). Measured on the live site that day: tapping Start endless on the Math section took 4.1
-- seconds, most of it the Worker waiting on some 90 reads of the question bank (7.5 MB, the whole
-- reviewed evidence of about 900 sampled questions to keep about 300).
--
-- 1. public.catalog_admission_evidence(jsonb): the parts of an answer key's reviewed evidence
--    (answer_key_entries.raw_model_response) that the admission check reads, and nothing else
--    (src/lib/question-bank/catalog-question-scope.ts readCatalogQuestionScope and
--    src/lib/question-bank/numeric-answer-set.ts numericAnswerSetFromEvidence). A key that is present
--    stays present, with its value as it is (a JSON null stays a null), and an absent key stays absent,
--    so the check gives the same answer on this as on the whole document. Its TypeScript twin is
--    admissionEvidence in src/lib/supabase/queries/catalog-pool-rows.ts; a test holds them together.
--
-- 2. public.catalog_pool_rows(...): one read for a quiz's questions. It applies the reads the pool
--    reader made one after another (src/lib/supabase/queries/catalog-question-pool.ts) in one query:
--      - the question's answer key tags the catalog skill (approved_tags, or evidence.approved_tags for
--        a generated key), on exactly one key row for that skill (a second one is ambiguous);
--        with p_single_key, exactly one key row at all (the check's own rule for its evidence);
--      - the evidence allows publication (student_publication_allowed is true where the check reads it);
--      - the question is live, publish_ready (or with a verified repair), in the practice pool (never a
--        question held for the full-length exams or tryouts), servable (public.servable: never an
--        ungraded generated question), in the Practice plan's set when p_practice_set, within the
--        difficulty levels, and of the catalog skill's subject, domain and topic clusters.
--    Questions come from p_only_ids, or for each of p_groups from its 72-skill tags (kind 'tag72',
--    question_skills72) or its catalog skill's answer keys (kind 'catalog'). With p_per_group, each group
--    keeps at most that many: the questions of a window that starts at p_from (a random id the caller
--    draws) and wraps round, never-answered by p_student first, spread over the difficulty levels the
--    way the practice set pool spreads them (src/lib/assembler/set-pool.ts).
--    One JSON array (so the Data API's 1,000-row cap never cuts a skill short), an element a question:
--    the group, the catalog skill, how many key rows the question has, the evidence above, and the
--    question as the pool reader's select of `*, answer_choices(*)` gives it (choices by letter), less
--    seven columns only the importer and the admin read (grader votes, figure quality, the question's
--    box on its page, source regions, explanation_v2, calculator sources, the figure model's name).
--    The seal (catalogQuestionPayloadHash), the reviewed tags and the variants' real questions are still
--    checked in TypeScript on every row, exactly as before: this only reads less, in one round trip.
--    Security invoker, stable, a fixed empty search path; only service_role may call it (the server's
--    admin client). Nothing is written.
--
-- 3. Two indexes. question_skills72 (skill_id, question_id) lets a 72-skill's window be read in id
--    order without sorting the skill. The partial index on live practice questions carries what the
--    gate and the reachable counts view (skill72_reachable_counts) read, so both can be answered from
--    the index: the view read the whole question table (five to twelve seconds when cold, 2026-11-26)
--    behind the portal's page every ten minutes, beside the student's next request.
--
-- No table or column is changed and no row is written. Additive; safe to run twice.
-- Rollback: supabase/rollbacks/20261204010000_catalog_pool_rows.down.sql

create or replace function public.catalog_admission_evidence(r jsonb)
returns jsonb
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when jsonb_typeof(r) = 'object' then (
      select coalesce(
        jsonb_object_agg(
          e.key,
          case
            when e.key = 'evidence' and jsonb_typeof(e.value) = 'object' then (
              select coalesce(jsonb_object_agg(i.key, i.value), '{}'::jsonb)
              from jsonb_each(e.value) as i
              where i.key = any (array[
                'approved_tags', 'question_id', 'stable_question_id', 'B_package_sha256',
                'B_student_sha256', 'D_original_record', 'independent_D_record',
                'independent_D_review_sha256', 'D_classification_record', 'D_classification_sha256',
                'student_publication_allowed', 'numeric_answer_set'
              ])
            )
            else e.value
          end
        ),
        '{}'::jsonb
      )
      from jsonb_each(r) as e
      where e.key = any (array[
        'kind', 'evidence', 'generated_key_artifact_sha256',
        'approved_tags', 'question_id', 'stable_question_id', 'B_package_sha256',
        'B_student_sha256', 'D_original_record', 'independent_D_record',
        'independent_D_review_sha256', 'D_classification_record', 'D_classification_sha256',
        'student_publication_allowed', 'numeric_answer_set'
      ])
    )
    else r
  end;
$$;

revoke all on function public.catalog_admission_evidence(jsonb) from public;
revoke execute on function public.catalog_admission_evidence(jsonb) from anon, authenticated;
grant execute on function public.catalog_admission_evidence(jsonb) to service_role;

comment on function public.catalog_admission_evidence(jsonb) is
  'The parts of answer_key_entries.raw_model_response the catalog admission check reads (catalog-question-scope.ts, numeric-answer-set.ts), keys and values as they are. Twin: admissionEvidence in src/lib/supabase/queries/catalog-pool-rows.ts.';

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
    select g.id as group_id, 'tag72'::text as kind, w.question_id
    from grp g
    cross join opts o
    cross join lateral (
      (
        select s.question_id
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
        select s.question_id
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
    ) w
    where g.kind = 'tag72' and p_per_group is not null
  ),
  tag_all as (
    select g.id as group_id, 'tag72'::text as kind, s.question_id
    from grp g
    join public.question_skills72 s on s.skill_id::text = g.id
    where g.kind = 'tag72' and p_per_group is null
  ),
  -- a catalog skill's window, by its answer keys' tags (the two expression indexes of
  -- 20261122010100_answer_key_skill_index.sql)
  key_window as (
    select g.id as group_id, 'catalog'::text as kind, w.question_id
    from grp g
    cross join opts o
    cross join lateral (
      (
        select e.question_id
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
        select e.question_id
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
    ) w
    where g.kind = 'catalog' and p_per_group is not null
  ),
  key_all as (
    select g.id as group_id, 'catalog'::text as kind, e.question_id
    from grp g
    join public.answer_key_entries e
      on e.raw_model_response -> 'approved_tags' ->> 'catalog_skill_id' = g.id
      or e.raw_model_response -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id' = g.id
    where g.kind = 'catalog' and p_per_group is null and e.question_id is not null
  ),
  id_list as (
    select null::text as group_id, 'ids'::text as kind, i.question_id
    from unnest(p_only_ids) as i(question_id)
    where p_only_ids is not null
  ),
  cand as (
    select distinct x.group_id, x.kind, x.question_id
    from (
      select * from tag_window
      union all select * from tag_all
      union all select * from key_window
      union all select * from key_all
      union all select * from id_list
    ) x
    where x.question_id is not null
  ),
  -- every key row of each question, with the catalog skill(s) it tags
  keyed as (
    select
      c.group_id,
      c.question_id,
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
        order by (n.question_id is not null), a.question_id
      ) as level_rank
    from admitted a
    left join answered n on n.question_id = a.question_id
  ),
  picked as (
    select
      r.*,
      row_number() over (
        partition by r.group_id
        order by r.level_rank, r.difficulty_level, r.question_id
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

create index if not exists question_skills72_skill_question_idx
  on public.question_skills72 (skill_id, question_id);

create index if not exists quiz_questions_practice_gate_idx
  on public.quiz_questions (id) include (difficulty_level, origin, release_tier, practice_plan)
  where is_live
    and publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
    and pool = 'practice';

notify pgrst, 'reload schema';
