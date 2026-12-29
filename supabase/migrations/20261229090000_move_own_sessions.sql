-- An outside tutor moves a session, or it and the weeks after it (founder, 2026-12-28: "make tutoring,
-- canceling, and moving sessions a breeze"). All of them move or none does, so a time is never lost: a clash,
-- or a session changed meanwhile on another tab, leaves every one where it was.
--   moved     done
--   changed   one was canceled, moved, held or reported on since the page was read
--   clash     the student already has a session with this tutor then
--
-- Safe beside the code that is live before the next deploy: one new function it never calls; no table changes.
-- Rollback: supabase/rollbacks/20261229090000_move_own_sessions.down.sql
create or replace function public.move_own_sessions(
  p_tutor uuid,
  p_student uuid,
  p_ids uuid[],
  p_from timestamptz[],
  p_to timestamptz[]
) returns text
language plpgsql
set search_path = ''
as $$
declare
  n integer := coalesce(cardinality(p_ids), 0);
  found_n integer;
  one record;
begin
  if n = 0 or cardinality(p_from) <> n or cardinality(p_to) <> n then
    return 'changed';
  end if;
  -- one tutor's moves go one after another
  perform pg_advisory_xact_lock(hashtextextended('own_sessions:' || p_tutor, 0));
  perform 1 from public.tutor_own_sessions where id = any (p_ids) order by id for update;
  select count(*) into found_n
    from unnest(p_ids, p_from) as w (id, was)
    join public.tutor_own_sessions s on s.id = w.id and s.starts_at = w.was
   where s.tutor_user_id = p_tutor and s.student_user_id = p_student and s.canceled_at is null
     and s.status_sent_at is null and s.starts_at > now();
  if found_n <> n then
    return 'changed';
  end if;
  if exists (
    select 1
      from unnest(p_ids, p_to) as w (id, goes)
      join public.tutor_own_sessions m on m.id = w.id
      join public.tutor_own_sessions o
        on o.tutor_user_id = p_tutor and o.student_user_id = p_student and o.canceled_at is null
       and o.id <> all (p_ids)
       and o.starts_at < w.goes + make_interval(mins => m.minutes)
       and o.starts_at + make_interval(mins => o.minutes) > w.goes
  ) then
    return 'clash';
  end if;
  -- moved later, the last goes first (and the other way round): a week that takes the next one's old time
  -- finds it free
  for one in
    select w.id, w.goes from unnest(p_ids, p_from, p_to) as w (id, was, goes)
     order by case when p_to[1] > p_from[1] then -extract(epoch from w.was) else extract(epoch from w.was) end
  loop
    update public.tutor_own_sessions set starts_at = one.goes where id = one.id;
  end loop;
  return 'moved';
end;
$$;
revoke all on function public.move_own_sessions(uuid, uuid, uuid[], timestamptz[], timestamptz[])
  from public, anon, authenticated;
grant execute on function public.move_own_sessions(uuid, uuid, uuid[], timestamptz[], timestamptz[])
  to service_role;
