-- The parents' evening report for thousands of families (wave 1, load).
--
-- One run read every family and wrote to them one after another, in the first two minutes of a half hour only:
-- whoever it did not reach got nothing that day. This function gives a run the next few families whose hour has
-- come and who have no report yet today, and notes them in the same step, so two runs never take the same one.
-- A run that stops in the middle leaves its families as "sending": a later run takes them up again after ten
-- minutes, three times at most. The email provider is given the same key each time, so none is sent twice.
--
-- The code from before does not know the function and writes the log as it did: both work on this database.
-- Undo: supabase/rollbacks/20270101020000_parent_reports_due.down.sql.

alter table public.parent_daily_email_log
  add column if not exists tries smallint not null default 1,
  add column if not exists tried_at timestamptz not null default now();

alter table public.parent_daily_email_log drop constraint if exists parent_daily_email_log_status_check;
alter table public.parent_daily_email_log add constraint parent_daily_email_log_status_check
  check (status in ('sending', 'sent', 'failed', 'skipped'));

-- p_take false: only how many wait (a dry run), nothing is noted.
create or replace function public.parent_reports_due(p_now timestamptz, p_most int, p_take boolean)
returns table (waiting bigint, families jsonb)
language plpgsql volatile security invoker set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  with zones as (
    -- each zone once; a name Postgres does not know counts as Central, as in the code
    select z.time_zone, case when n.name is null then 'America/Chicago' else z.time_zone end as known
    from (select distinct u.time_zone from public.users u
          where exists (select 1 from public.parent_student_links l where l.parent_user_id = u.id)) z
    left join pg_catalog.pg_timezone_names n on n.name = z.time_zone
  ),
  clocks as (
    select time_zone, known, (p_now at time zone known) as here from zones
  ),
  due as (
    select l.parent_user_id, l.student_user_id, c.here::date as day, p.email, p.first_name, p.time_zone,
           coalesce(nullif(s.daily_email_time, ''), '20:00')::time as chosen, d.tries
    from public.parent_student_links l
    join public.users p on p.id = l.parent_user_id
    join clocks c on c.time_zone is not distinct from p.time_zone
    left join public.parent_email_settings s on s.parent_user_id = l.parent_user_id
    left join public.parent_daily_email_log d on d.parent_user_id = l.parent_user_id
      and d.student_user_id = l.student_user_id and d.report_day = c.here::date
    where p.email is not null
      -- a row with no time is a parent who switched the report off
      and (s.parent_user_id is null or s.daily_email_time is not null)
      -- from the hour they chose, for two hours, on the same day
      and c.here::time >= coalesce(nullif(s.daily_email_time, ''), '20:00')::time
      and c.here - (c.here::date + coalesce(nullif(s.daily_email_time, ''), '20:00')::time) < interval '2 hours'
      -- not one who joined after that hour
      and l.created_at <= p_now - (c.here - (c.here::date + coalesce(nullif(s.daily_email_time, ''), '20:00')::time))
      and (d.status is null
           or (d.status in ('sending', 'failed') and d.tries < 3 and d.tried_at < p_now - interval '10 minutes'))
  ),
  next as (
    select * from due order by chosen, parent_user_id, student_user_id limit case when p_take then p_most else 0 end
  ),
  taken as (
    insert into public.parent_daily_email_log as g
      (parent_user_id, student_user_id, report_day, status, tries, tried_at)
    select n.parent_user_id, n.student_user_id, n.day, 'sending', 1, p_now from next n
    on conflict (parent_user_id, student_user_id, report_day) do update
      set status = 'sending', tries = g.tries + 1, tried_at = p_now
      where g.status in ('sending', 'failed') and g.tried_at < p_now - interval '10 minutes'
    returning g.parent_user_id, g.student_user_id, g.report_day
  )
  select (select count(*) from due),
    (select coalesce(jsonb_agg(jsonb_build_object(
        'day', t.report_day, 'parent_id', n.parent_user_id, 'email', n.email, 'first_name', n.first_name,
        'time_zone', n.time_zone,
        'student', jsonb_build_object('id', c.id, 'clerk_id', c.clerk_id, 'first_name', c.first_name,
                                      'last_name', c.last_name, 'time_zone', c.time_zone))), '[]')
     from taken t
     join next n using (parent_user_id, student_user_id)
     join public.users c on c.id = t.student_user_id);
end $$;

revoke all on function public.parent_reports_due(timestamptz, int, boolean) from public, anon, authenticated;
grant execute on function public.parent_reports_due(timestamptz, int, boolean) to service_role;
