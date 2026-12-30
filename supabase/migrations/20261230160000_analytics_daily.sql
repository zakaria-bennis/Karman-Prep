-- Analytics kept small (founder, 2026-12-29: "I need to be able to see where they stop").
--
-- analytics_daily    small daily totals (how often, how many seconds), with no person, device or visit on
--                    them. At most 600 rows a day, however many people come: past that, a new key is
--                    counted under "other".
-- analytics_record   the one way in: writes the public site's own rows (analytics_events) and adds to the
--                    totals. A student who holds a school seat is left out of both.
-- analytics_week     the numbers of one stretch of time, as counts only: no name, email or id leaves it.
--                    Read by Admin's Growth page and by GET /api/numbers.
--
-- Additive for the code that is live when this runs: that code writes analytics_events directly and calls
-- visits_since, and both still work. Three indexes nothing reads are dropped, which makes a row smaller.
-- Rollback: supabase/rollbacks/20261230160000_analytics_daily.down.sql

create table if not exists public.analytics_daily (
  day     date    not null,
  name    text    not null check (name ~ '^[a-z][a-z_]{1,29}$'),
  key     text    not null check (char_length(key) between 1 and 80),
  n       bigint  not null default 0,
  amount  bigint  not null default 0,
  primary key (day, name, key)
);
comment on table public.analytics_daily is
  'Daily usage totals (US Central days): times and seconds or milliseconds. No person on any row. Server only.';
alter table public.analytics_daily enable row level security;
revoke all on table public.analytics_daily from public, anon, authenticated;
grant select, insert, update, delete on table public.analytics_daily to service_role;

drop index if exists public.analytics_events_name_idx;
drop index if exists public.analytics_events_anon_idx;
drop index if exists public.analytics_events_session_idx;

create or replace function public.analytics_record(p_user text, p_rows jsonb, p_counts jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_day  date := (now() at time zone 'America/Chicago')::date;
  v_full boolean;
begin
  if p_user is not null and exists (
    select 1 from public.school_seats s join public.users u on u.id = s.student_user_id
    where u.clerk_id = p_user and s.removed_at is null
  ) then
    return;
  end if;

  insert into public.analytics_events (occurred_at, user_id, anonymous_id, session_id, surface, path, name,
    props, referrer_host, utm_source, utm_medium, utm_campaign, device)
  select r.occurred_at, r.user_id, r.anonymous_id, r.session_id, r.surface, r.path, r.name,
    coalesce(r.props, '{}'::jsonb), r.referrer_host, r.utm_source, r.utm_medium, r.utm_campaign, r.device
  from jsonb_populate_recordset(null::public.analytics_events, coalesce(p_rows, '[]'::jsonb)) r;

  if jsonb_array_length(coalesce(p_counts, '[]'::jsonb)) = 0 then return; end if;
  select count(*) >= 600 into v_full from public.analytics_daily where day = v_day;
  insert into public.analytics_daily as d (day, name, key, n, amount)
  select v_day, c.name,
    case when v_full and not exists (
      select 1 from public.analytics_daily x where x.day = v_day and x.name = c.name and x.key = c.key
    ) then 'other' else c.key end as k,
    sum(c.n), sum(c.amount)
  from jsonb_to_recordset(p_counts) as c(name text, key text, n bigint, amount bigint)
  group by 2, 3
  order by 2, 3 -- one order for every writer, so two never wait on each other
  on conflict (day, name, key) do update set n = d.n + excluded.n, amount = d.amount + excluded.amount;
end
$$;
revoke all on function public.analytics_record(text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.analytics_record(text, jsonb, jsonb) to service_role;

create or replace function public.analytics_week(p_from timestamptz, p_to timestamptz, p_steps text[])
returns jsonb
language sql
stable
set search_path = ''
as $$
with
-- ---- the public site ----
raw as materialized (
  select e.* from public.analytics_events e
  where e.occurred_at >= p_from and e.occurred_at < p_to and e.surface in ('site', 'server')
),
-- a device seen with an account is that account all week
same as (
  select distinct on (anonymous_id) anonymous_id, user_id from raw
  where anonymous_id is not null and user_id is not null order by anonymous_id, id
),
ev as materialized (
  select r.id, r.occurred_at, r.session_id, r.surface, r.path, r.name, r.props, r.referrer_host, r.utm_source,
    coalesce(r.user_id, s.user_id, r.anonymous_id::text) as who, coalesce(r.user_id, s.user_id) as account
  from raw r left join same s using (anonymous_id)
  where not exists (
    select 1 from public.users u where u.clerk_id = coalesce(r.user_id, s.user_id) and u.role = 'admin'
  )
),
site as materialized (select * from ev where surface = 'site'),
visitors as materialized (select distinct who from site where name = 'page_view'),
-- an account made this week, by someone whose visit we may count
joined as materialized (
  select distinct v.who from visitors v join public.users u on u.clerk_id = v.who
  where u.created_at >= p_from and u.created_at < p_to
),
form as materialized (
  select who, props->>'step' as step, props->>'kind' as kind, props->>'seconds' as seconds
  from site where name = 'form_step' and props->>'form' = 'onboarding'
),
path(step, n) as (
  select 'visited', count(*) from visitors
  union all select 'began', count(distinct who) from form where kind = 'next'
  union all select 'finished', count(distinct who) from form where step = 'plan' and kind = 'view'
  union all select 'account', count(*) from joined
  union all select e.name, count(distinct e.who) from ev e join visitors v using (who)
    where e.surface = 'server' and e.name in ('test_started', 'checkout_started', 'trial_started', 'paid')
    group by 1
),
steps as (select step, ord from unnest(p_steps) with ordinality as t(step, ord)),
furthest as (
  select f.who, max(s.ord) as ord from form f join steps s using (step)
  where f.kind in ('view', 'next') group by 1
),
per_step as (
  select s.step, s.ord,
    count(distinct f.who) filter (where f.kind = 'view') as reached,
    case when s.step = 'account'
      then count(distinct f.who) filter (where f.kind = 'view' and f.who in (select who from joined))
      else count(distinct f.who) filter (where f.kind in ('next', 'choice')) end as answered,
    (select count(*) from furthest x where x.ord = s.ord and x.who not in (select who from joined)) as stopped,
    percentile_cont(0.5) within group (order by f.seconds::numeric)
      filter (where f.kind = 'next' and f.seconds is not null) as seconds,
    percentile_cont(0.5) within group (order by f.seconds::numeric)
      filter (where f.kind = 'leave' and f.seconds is not null) as leave_seconds
  from steps s left join form f using (step) group by 1, 2
),
-- ---- the pricing page, visit by visit ----
priced as (
  select session_id, max(occurred_at) filter (where name = 'page_view') as last_open,
    count(*) filter (where name = 'page_view') as opens,
    coalesce(sum((props->>'seconds')::int) filter (where name = 'page_time'), 0) as seconds
  from site where path = '/pricing' and session_id is not null group by 1
  having count(*) filter (where name = 'page_view') > 0
),
after_price as (
  select p.session_id, p.opens, p.seconds, x.name, x.path, x.props->>'to' as go
  from priced p left join lateral (
    select s.name, s.path, s.props from site s
    where s.session_id = p.session_id and s.occurred_at >= p.last_open
      and (s.name = 'cta_click' or (s.name = 'page_view' and s.path <> '/pricing'))
    order by s.occurred_at, s.id limit 1
  ) x on true
),
price_next as (
  select seconds, opens, case
    when name is null then 'left'
    when go = 'checkout' or path ~ '^/(checkout|reserve|private-tutoring/start)(/|$)' then 'payment'
    when go = 'sign_up' or path ~ '^/(onboarding|free-practice-test|auth/sign-up)(/|$)' then 'free'
    else 'page' end as next
  from after_price
),
-- ---- where visits begin and end ----
visits as (select count(distinct session_id) as n from site where name = 'page_view'),
first_source as (
  select distinct on (who) who, coalesce(utm_source, referrer_host, 'Direct') as source
  from site where name = 'page_view' order by who, occurred_at, id
),
sources as (
  select source, count(*) as visitors, count(*) filter (where who in (select who from joined)) as accounts
  from first_source group by 1 order by 2 desc, 1 limit 8
),
last_page as (
  select distinct on (session_id) session_id, path from site
  where name = 'page_view' and session_id is not null order by session_id, occurred_at desc, id desc
),
-- ---- students: from accounts and practice, never from page tracking ----
students as materialized (
  select clerk_id, created_at from public.users where role = 'student' and clerk_id like 'user\_%'
),
practiced as materialized (
  select distinct student_id from (
    select student_id from public.quiz_run_responses
      where answered_at >= p_from and answered_at < p_to and student_answer <> ''
    union all select student_id from public.catalog_practice_responses where answered_at >= p_from and answered_at < p_to
    union all select student_id from public.question_responses where answered_at >= p_from and answered_at < p_to
    union all select student_id from public.daily_challenge_answers where answered_at >= p_from and answered_at < p_to
    union all select student_id from public.exam_responses
      where updated_at >= p_from and updated_at < p_to and answer is not null
  ) a join students s on s.clerk_id = a.student_id
),
fresh as (select * from students where created_at >= p_from and created_at < p_to),
before as (select * from students where created_at >= p_from - (p_to - p_from) and created_at < p_from),
-- ---- the daily totals ----
daily as (
  select name, key, sum(n) as n, sum(amount) as amount from public.analytics_daily
  where day >= (p_from at time zone 'America/Chicago')::date and day < (p_to at time zone 'America/Chicago')::date
  group by 1, 2
)
select jsonb_build_object(
  'path', (select jsonb_object_agg(step, n) from path),
  'steps', (select jsonb_agg(jsonb_build_object('step', step, 'reached', reached, 'answered', answered,
      'stopped', stopped, 'seconds', round(seconds), 'leaveSeconds', round(leave_seconds)) order by ord) from per_step),
  'pricing', (select jsonb_build_object('visits', count(*), 'opens', coalesce(sum(opens), 0),
      'seconds', round(percentile_cont(0.5) within group (order by seconds)),
      'under10', count(*) filter (where seconds < 10),
      'under30', count(*) filter (where seconds >= 10 and seconds < 30),
      'under60', count(*) filter (where seconds >= 30 and seconds < 60),
      'longer', count(*) filter (where seconds >= 60),
      'left', count(*) filter (where next = 'left'), 'free', count(*) filter (where next = 'free'),
      'payment', count(*) filter (where next = 'payment'), 'page', count(*) filter (where next = 'page'))
    from price_next),
  'visits', (select n from visits),
  'sources', (select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) from sources s),
  'lastPages', (select coalesce(jsonb_agg(to_jsonb(l)), '[]'::jsonb) from (
      select path, count(*) as visits from last_page group by 1 order by 2 desc, 1 limit 8) l),
  'missing', (select coalesce(jsonb_agg(to_jsonb(m)), '[]'::jsonb) from (
      select path, count(*) as times from site where name = 'missing_page' group by 1 order by 2 desc, 1 limit 8) m),
  'errors', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
      select key as page, n as times from daily where name = 'error' order by n desc, key limit 8) x),
  'speed', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
      select key as what, n as times, round(amount / n) as ms from daily where name = 'speed' and n > 0
      order by amount / n desc, key limit 8) x),
  'portal', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
      select key as part, n as opens, round(amount / 60.0) as minutes from daily where name = 'portal'
      order by amount desc, key limit 12) x),
  'students', jsonb_build_object(
    'fresh', (select count(*) from fresh),
    'freshDone', (select count(*) from fresh f where exists (
        select 1 from public.quiz_runs r where r.student_id = f.clerk_id and r.completed_at < f.created_at + interval '1 day')
      or exists (
        select 1 from public.exam_sittings x where x.student_id = f.clerk_id and x.completed_at < f.created_at + interval '1 day')),
    'practiced', (select count(*) from practiced),
    'before', (select count(*) from before),
    'cameBack', (select count(*) from before b join practiced p on p.student_id = b.clerk_id))
)
$$;
revoke all on function public.analytics_week(timestamptz, timestamptz, text[]) from public, anon, authenticated;
grant execute on function public.analytics_week(timestamptz, timestamptz, text[]) to service_role;
