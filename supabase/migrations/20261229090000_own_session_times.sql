-- When an outside tutor's own sessions are: added, or moved, one or a week apart, all of them or none
-- (founder, 2026-12-28: "make tutoring, canceling, and moving sessions a breeze", and a time that overlaps
-- another student's "just blocks it and it tells you why"). No two sessions of one tutor may share a minute;
-- one that starts as another ends is fine. Adding and moving wait for each other, one tutor at a time, so two
-- tabs cannot both take a time. Sessions that overlapped before this stay, and can be moved or canceled.
--
-- Safe beside the code that is live before the next deploy: three new functions it never calls; no table
-- changes.
-- Rollback: supabase/rollbacks/20261229090000_own_session_times.down.sql

-- The first thing this tutor already teaches that one of these times would run into, or null:
--   on        the time asked for
--   start,    when the other one is
--   end
--   student   whose it is; null for a class
-- p_except are the sessions being moved: they leave their old times.
create or replace function public.own_session_clash(
  p_tutor uuid,
  p_starts timestamptz[],
  p_minutes integer[],
  p_except uuid[]
) returns jsonb
language sql
stable
set search_path = ''
as $$
  with busy (starts, ends, student) as (
    -- only students still on the tutor's code: a session with one who left is on no one's Schedule
    select o.starts_at, o.starts_at + make_interval(mins => o.minutes), o.student_user_id
      from public.tutor_own_sessions o
     where o.tutor_user_id = p_tutor and o.canceled_at is null
       and o.id <> all (coalesce(p_except, '{}'))
       and exists (
         select 1
           from public.tutor_affiliate_redemptions r
           join public.tutor_affiliates a on a.id = r.affiliate_id
          where a.tutor_user_id = p_tutor and r.student_user_id = o.student_user_id
            and r.removed_at is null
       )
    union all
    -- Karman's bookings; a seat in a class is one too
    select b.scheduled_start, b.scheduled_end, case when b.cohort_id is null then b.student_id end
      from public.bookings b
     where b.tutor_id = p_tutor and b.status <> 'cancelled'
    union all
    select c.scheduled_start, c.scheduled_end, null
      from public.sessions c
     where c.tutor_id = p_tutor and c.cohort_id is not null and c.status <> 'cancelled'
  )
  select jsonb_build_object('on', w.goes, 'start', b.starts, 'end', b.ends, 'student', b.student)
    from unnest(p_starts, p_minutes) as w (goes, minutes)
    join busy b on b.starts < w.goes + make_interval(mins => w.minutes) and b.ends > w.goes
   order by w.goes, b.starts
   limit 1;
$$;

-- Adds a session at each of these times. Answers {done: added, ids}, or {done: clash} with the clash.
create or replace function public.add_own_sessions(
  p_tutor uuid,
  p_student uuid,
  p_starts timestamptz[],
  p_minutes integer
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  clash jsonb;
  made uuid[];
begin
  perform pg_advisory_xact_lock(hashtextextended('own_sessions:' || p_tutor, 0));
  clash := public.own_session_clash(
    p_tutor, p_starts, array_fill(p_minutes, array[cardinality(p_starts)]), null
  );
  if clash is not null then
    return clash || jsonb_build_object('done', 'clash');
  end if;
  with new as (
    insert into public.tutor_own_sessions (tutor_user_id, student_user_id, starts_at, minutes)
    select p_tutor, p_student, s, p_minutes from unnest(p_starts) as s
    returning id
  )
  select array_agg(id) into made from new;
  return jsonb_build_object('done', 'added', 'ids', to_jsonb(made));
end;
$$;

-- Moves these sessions of one student. Answers {done: moved}, {done: clash} with the clash, or
-- {done: changed}: one was canceled, moved, held or reported on since the page was read.
create or replace function public.move_own_sessions(
  p_tutor uuid,
  p_student uuid,
  p_ids uuid[],
  p_from timestamptz[],
  p_to timestamptz[]
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  n integer := coalesce(cardinality(p_ids), 0);
  lengths integer[];
  clash jsonb;
  one record;
begin
  if n = 0 or cardinality(p_from) <> n or cardinality(p_to) <> n then
    return jsonb_build_object('done', 'changed');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('own_sessions:' || p_tutor, 0));
  perform 1 from public.tutor_own_sessions where id = any (p_ids) order by id for update;
  select array_agg(s.minutes order by w.place) into lengths
    from unnest(p_ids, p_from) with ordinality as w (id, was, place)
    join public.tutor_own_sessions s on s.id = w.id and s.starts_at = w.was
   where s.tutor_user_id = p_tutor and s.student_user_id = p_student and s.canceled_at is null
     and s.status_sent_at is null and s.starts_at > now();
  if coalesce(cardinality(lengths), 0) <> n then
    return jsonb_build_object('done', 'changed');
  end if;
  clash := public.own_session_clash(p_tutor, p_to, lengths, p_ids);
  if clash is not null then
    return clash || jsonb_build_object('done', 'clash');
  end if;
  -- moved later, the last goes first (and the other way round): a week that takes the next one's old time
  -- finds it free
  for one in
    select w.id, w.goes from unnest(p_ids, p_from, p_to) as w (id, was, goes)
     order by case when p_to[1] > p_from[1] then -extract(epoch from w.was) else extract(epoch from w.was) end
  loop
    update public.tutor_own_sessions set starts_at = one.goes where id = one.id;
  end loop;
  return jsonb_build_object('done', 'moved');
end;
$$;

revoke all on function public.own_session_clash(uuid, timestamptz[], integer[], uuid[])
  from public, anon, authenticated;
revoke all on function public.add_own_sessions(uuid, uuid, timestamptz[], integer)
  from public, anon, authenticated;
revoke all on function public.move_own_sessions(uuid, uuid, uuid[], timestamptz[], timestamptz[])
  from public, anon, authenticated;
grant execute on function public.own_session_clash(uuid, timestamptz[], integer[], uuid[])
  to service_role;
grant execute on function public.add_own_sessions(uuid, uuid, timestamptz[], integer) to service_role;
grant execute on function public.move_own_sessions(uuid, uuid, uuid[], timestamptz[], timestamptz[])
  to service_role;
