-- How many answers were given each day, everywhere answers are saved. Admin's home and its Growth page used to
-- download the time of every answer of the last 14 or 30 days to count them: with 3,000 students that was 200
-- requests and 37 seconds of database work to open one page (measured 2026-12-23 on a made-up copy). Now the
-- database counts, and sends one short row a day. The sources are the ones the admin person page counts.
-- `create or replace`, and only the server may run it.

create or replace function public.answers_per_day(p_since timestamptz, p_zone text)
returns table (day date, answers bigint)
language sql
stable
set search_path = ''
as $$
  select (t.at at time zone p_zone)::date, count(*)
  from (
    -- a time trial keeps its unanswered questions as blank rows: not answers
    select answered_at as at from public.quiz_run_responses where answered_at >= p_since and student_answer <> ''
    union all
    select answered_at from public.catalog_practice_responses where answered_at >= p_since
    union all
    select updated_at from public.exam_responses where updated_at >= p_since and answer is not null
    union all
    select answered_at from public.daily_challenge_answers where answered_at >= p_since
    union all
    select answered_at from public.question_responses where answered_at >= p_since
  ) t
  group by 1
$$;
revoke all on function public.answers_per_day(timestamptz, text) from public, anon, authenticated;
grant execute on function public.answers_per_day(timestamptz, text) to service_role;

-- The Growth page's visits: students active in the portal each day and over the whole time, and people on the
-- public site. It used to download one row per person per day, 43 requests with 3,000 students.
create or replace function public.visits_since(p_first date, p_zone text) returns jsonb
language sql
stable
set search_path = ''
as $$
  with seen as materialized (
    select distinct (e.occurred_at at time zone p_zone)::date as day, e.surface,
      coalesce(e.user_id, e.anonymous_id::text) as who,
      e.surface = 'portal' and u.role is not distinct from 'student' as student
    from public.analytics_events e
    left join public.users u on u.clerk_id = e.user_id
    where e.occurred_at >= (p_first::timestamp at time zone p_zone) and e.surface in ('site', 'portal')
  )
  select jsonb_build_object(
    'daily', coalesce((
      select jsonb_object_agg(day, n) from (select day, count(*) n from seen where student group by day) d
    ), '{}'::jsonb),
    'students', (select count(distinct who) from seen where student),
    'visitors', (select count(distinct who) from seen where surface = 'site')
  )
$$;
revoke all on function public.visits_since(date, text) from public, anon, authenticated;
grant execute on function public.visits_since(date, text) to service_role;

-- answers are saved in the order they are given, so this index stays a few kilobytes
create index if not exists quiz_run_responses_answered_brin
  on public.quiz_run_responses using brin (answered_at) with (pages_per_range = 32);
