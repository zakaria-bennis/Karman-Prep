-- The Daily 10's candidate cache (design: db-speed/DAILY10-CACHE.md, 2026-12-07).
--
-- On live's small machine the Daily 10's sampled read (catalog_pool_rows over 16 skills) runs the
-- gate on every tagged key of each skill's window: 16,500 buffers, 2 to 9 s. This table keeps, per
-- pool, catalog skill and level, the ids of the questions that passed the same gate when it was last
-- filled. A start reads a few ids per skill and level from it (daily_candidate_ids), then reads only
-- the questions it chose through catalog_pool_rows' p_only_ids path, which runs the full gate again on
-- each of them. So the cache only says where to look: a stale row can make a skill come up short
-- (the app then falls back to today's read), never serve a question the gate now refuses.
--
-- Pools: core = the Practice plan's set (practice_plan), levels 1 to 6; mastery = every servable
-- question, levels 1 to 7. Both tag paths count (approved_tags, evidence.approved_tags), as in
-- catalog_pool_rows.
--
-- Refresh: refresh_daily_candidates(), called here once (so the table is never empty after the
-- merge), by the generated switch when it flips (src/lib/generator/switch.ts), and once a day by
-- pg_cron. The question import and publish tools do not call it: a question published since the last
-- fill is offered from the next one (at most a day), and one unpublished since is dropped by the gate
-- on the served ids. The app falls back to the full read when the fill is over 26 hours old or was
-- made under the other value of show_graded_generated, so the design is correct without pg_cron.
--
-- The swap is DELETE then INSERT inside the function's one transaction. A reader under READ COMMITTED
-- (every PostgREST call) takes its snapshot when its statement starts, so it sees all the old rows
-- (the swap has not committed) or all the new rows (it has), never an empty table. DELETE takes ROW
-- EXCLUSIVE on this table only, which does not block readers (TRUNCATE would take ACCESS EXCLUSIVE and
-- block them, so it is not used). A second refresh at the same time waits on the advisory lock.
--
-- Rollback: supabase/rollbacks/20261207200000_daily_candidates.down.sql

create table if not exists public.daily_candidates (
  pool text not null check (pool in ('core', 'mastery')),
  skill text not null,
  level smallint not null check (level between 1 and 7),
  question_id uuid not null,
  primary key (pool, skill, level, question_id)
);

create table if not exists public.daily_candidates_meta (
  id boolean primary key default true check (id),
  refreshed_at timestamptz not null,
  generated_shown boolean not null,
  core_rows integer not null,
  mastery_rows integer not null
);

alter table public.daily_candidates enable row level security;
alter table public.daily_candidates_meta enable row level security;
revoke all on public.daily_candidates, public.daily_candidates_meta from public, anon, authenticated;
grant select on public.daily_candidates, public.daily_candidates_meta to service_role;

create or replace function public.refresh_daily_candidates()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  shown boolean := public.graded_generated_shown();
  core_n integer;
  mastery_n integer;
begin
  -- one refresh at a time; a second waits, then fills again from the then-current bank
  perform pg_advisory_xact_lock(hashtext('public.refresh_daily_candidates'));

  delete from public.daily_candidates;

  -- The gate's first step (as catalog_pool_rows' gated) and the cheap part of its admission step (its
  -- admitted): exactly one key row names the question under the skill, that row allows publication,
  -- the question's subject is the skill's (catalog ids start ma- for math, rw- for reading and
  -- writing), and the held-back rows the app drops (bank.ts HELD_BACK_PREFIXES) are left out. The
  -- domain and cluster match needs the app's catalog, which the database does not hold: a row that
  -- fails it only costs a slot, as the gate on the served ids drops it.
  insert into public.daily_candidates (pool, skill, level, question_id)
  with keyed as (
    select e.question_id, t.skill,
      (
        case
          when e.raw_model_response ->> 'kind' = 'independently_confirmed_generated'
            then e.raw_model_response -> 'evidence'
          else e.raw_model_response
        end
      ) -> 'student_publication_allowed' = 'true'::jsonb as allowed
    from public.answer_key_entries e
    cross join lateral (
      select distinct v.skill
      from (values
        (e.raw_model_response -> 'approved_tags' ->> 'catalog_skill_id'),
        (e.raw_model_response -> 'evidence' -> 'approved_tags' ->> 'catalog_skill_id')
      ) v(skill)
      where v.skill is not null
    ) t
    where e.question_id is not null
  ),
  one_row as (
    select question_id, skill
    from keyed
    group by question_id, skill
    having count(*) = 1 and bool_and(coalesce(allowed, false))
  )
  select p.pool, o.skill, q.difficulty_level, q.id
  from one_row o
  join public.quiz_questions q on q.id = o.question_id
  cross join lateral (values ('core'), ('mastery')) p(pool)
  where q.is_live
    and q.publish_status in ('publish_ready', 'publish_ready_with_verified_repair')
    and q.pool = 'practice'
    and public.servable_given(q, shown)
    and q.difficulty_level between 1 and 7
    and q.id::text not like 'bcdb21e4%'
    and (o.skill like 'ma-%') = (q.subject::text = 'math')
    and (p.pool = 'mastery' or (q.practice_plan and q.difficulty_level <= 6));

  select count(*) filter (where pool = 'core'), count(*) filter (where pool = 'mastery')
    into core_n, mastery_n
  from public.daily_candidates;

  insert into public.daily_candidates_meta (id, refreshed_at, generated_shown, core_rows, mastery_rows)
  values (true, now(), shown, core_n, mastery_n)
  on conflict (id) do update
    set refreshed_at = excluded.refreshed_at,
        generated_shown = excluded.generated_shown,
        core_rows = excluded.core_rows,
        mastery_rows = excluded.mastery_rows;

  return jsonb_build_object('core', core_n, 'mastery', mastery_n, 'generated_shown', shown);
end;
$$;

revoke all on function public.refresh_daily_candidates() from public, anon, authenticated;
grant execute on function public.refresh_daily_candidates() to service_role;

-- A start's candidates: for each skill and level, up to p_per_level ids from p_from upward, wrapping
-- to the lowest ids when the level runs out above it. Also the fill's age and switch value, and the
-- switch's value now, so the app can fall back in the same round trip. Reads the primary key only.
create or replace function public.daily_candidate_ids(
  p_pool text,
  p_skills text[],
  p_from uuid,
  p_per_level integer default 8
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'refreshed_at', (select m.refreshed_at from public.daily_candidates_meta m),
    'generated_shown_at_fill', (select m.generated_shown from public.daily_candidates_meta m),
    'generated_shown_now', (select public.graded_generated_shown()),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_array(r.skill, r.level, r.question_id))
      from (
        select s.skill, l.level, w.question_id
        from unnest(p_skills) as s(skill)
        cross join generate_series(1, 7) as l(level)
        cross join lateral (
          select x.question_id
          from (
            (
              select c.question_id, 0 as half
              from public.daily_candidates c
              where c.pool = p_pool and c.skill = s.skill and c.level = l.level
                and c.question_id >= p_from
              order by c.question_id
              limit p_per_level
            )
            union all
            (
              select c.question_id, 1 as half
              from public.daily_candidates c
              where c.pool = p_pool and c.skill = s.skill and c.level = l.level
                and c.question_id < p_from
              order by c.question_id
              limit p_per_level
            )
          ) x
          order by x.half, x.question_id
          limit p_per_level
        ) w
      ) r
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.daily_candidate_ids(text, text[], uuid, integer) from public, anon, authenticated;
grant execute on function public.daily_candidate_ids(text, text[], uuid, integer) to service_role;

-- The first fill: the cache is never empty after this migration. About 8.5 s of reads on live's Micro
-- compute (EXPLAIN ANALYZE of the same select, 2026-12-07: 67,400 buffers) plus about 22,000 inserts.
set local statement_timeout = '120s';
select public.refresh_daily_candidates();

-- The safety-net refresh, once a day at 09:17 UTC (4:17 am Eastern, 1:17 am Pacific: the quietest
-- hour for US students). The fill reads about 67,000 buffers (8.5 s on live's Micro compute), so it
-- does not run hourly beside student reads. The app's 26-hour rule allows one missed day; the
-- generated switch refreshes on its own flip (src/lib/generator/switch.ts). The job's command sets
-- its own statement timeout. Guarded twice, so this migration always completes: only where pg_cron
-- is offered, and any error (listed but not permitted, no cron schema) becomes a notice.
do $cron$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.unschedule(jobid) from cron.job where jobname = 'refresh-daily-candidates';
    perform cron.schedule(
      'refresh-daily-candidates',
      '17 9 * * *',
      $job$set statement_timeout = '120s'; select public.refresh_daily_candidates()$job$
    );
  else
    raise notice 'pg_cron is not available: daily_candidates is refreshed by its callers only';
  end if;
exception when others then
  raise notice 'pg_cron could not be set up (%): daily_candidates is refreshed by its callers only',
    sqlerrm;
end;
$cron$;
