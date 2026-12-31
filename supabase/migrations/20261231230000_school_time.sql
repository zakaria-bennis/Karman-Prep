-- ============================================================
-- A school's time is a last day the founder sets (his answer, 2026-12-30: a school pays by his invoice, and he marks
-- it paid with a new end date), and the two moves a class could not make.
--
--   schools.paid_at     when he last marked it paid. Null: still its free time.
--   schools.closed_at   he closed the school. Null: open. Opening it again empties it.
--   schools.free_until  stays the school's last day, free or paid.
--
--   set_school_time      a new last day, for the school and for the Pro of every student in it, in one step. Also
--                        opens a closed school again.
--   close_school         closes it now, and its students' Pro with it.
--   reopen_school_class  opens a closed class with the students who sat in it when it closed.
--   move_school_student  a student to another open class of the same school, in one step: their Pro never stops.
--
-- Who may call each is checked in the server code first; execute is granted to service_role alone.
--
-- Safe beside the code that is live before the next deploy: it reads neither column and calls none of these.
-- schools.billing_status and the two stripe columns are no longer read by the new code. They stay for the live one,
-- and free_questions_from still asks billing_status whether a school is over, so a new last day sets it back.
--
-- To undo: supabase/rollbacks/20261231230000_school_time.down.sql
-- ============================================================

alter table public.schools add column if not exists paid_at timestamptz;
alter table public.schools add column if not exists closed_at timestamptz;

create or replace function public.set_school_time(p_school_id uuid, p_until date, p_paid boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_until is null or p_until < (pg_catalog.now() at time zone 'UTC')::date then
    raise exception 'a school''s last day cannot be in the past';
  end if;
  update public.schools
  set free_until = p_until,
      paid_at = case when p_paid then pg_catalog.now() else paid_at end,
      closed_at = null,
      billing_status = 'free_year',
      updated_at = pg_catalog.now()
  where id = p_school_id;
  if not found then
    return false;
  end if;
  -- the end of that day everywhere, as endOfDayEverywhere (src/lib/billing/rules.ts)
  update public.plan_grants
  set expires_at = (p_until::timestamp at time zone 'UTC') + interval '36 hours'
  where source = 'school' and source_ref = p_school_id::text and revoked_at is null;
  return true;
end;
$$;

create or replace function public.close_school(p_school_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.schools
  set closed_at = pg_catalog.now(), billing_status = 'free_year', updated_at = pg_catalog.now()
  where id = p_school_id and closed_at is null;
  if not found then
    return false;
  end if;
  -- one whose time had ended keeps the day it ended
  update public.plan_grants
  set expires_at = pg_catalog.now()
  where source = 'school' and source_ref = p_school_id::text and revoked_at is null
    and (expires_at is null or expires_at > pg_catalog.now());
  return true;
end;
$$;

create or replace function public.reopen_school_class(p_school_id uuid, p_class_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_closed timestamptz;
  v_until  date;
  v_back   uuid[];
begin
  select c.archived_at, s.free_until into v_closed, v_until
  from public.school_classes as c
  join public.schools as s on s.id = c.school_id
  where c.id = p_class_id and c.school_id = p_school_id and c.archived_at is not null
    and s.closed_at is null
  for update of c;
  if v_closed is null then
    return null;
  end if;
  update public.school_classes set archived_at = null where id = p_class_id;

  -- close_school_class removes its seats at the very moment it closes the class
  with back as (
    update public.school_seats as t
    set removed_at = null, removed_by_user_id = null
    where t.class_id = p_class_id and t.removed_at = v_closed
    returning t.student_user_id
  )
  select coalesce(pg_catalog.array_agg(distinct b.student_user_id), '{}'::uuid[]) into v_back from back as b;

  update public.plan_grants as g
  set revoked_at = null,
      expires_at = (v_until::timestamp at time zone 'UTC') + interval '36 hours'
  from public.users as u
  where u.id = any (v_back) and g.user_id = u.clerk_id
    and g.source = 'school' and g.source_ref = p_school_id::text and g.revoked_at is not null;
  return pg_catalog.cardinality(v_back);
end;
$$;

create or replace function public.move_school_student(
  p_school_id uuid, p_seat_id uuid, p_to_class_id uuid, p_actor_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid;
begin
  -- a share lock, as a join takes: the class cannot close in between
  perform 1 from public.school_classes as c
  where c.id = p_to_class_id and c.school_id = p_school_id and c.archived_at is null
  for share;
  if not found then
    return false;
  end if;
  update public.school_seats
  set removed_at = pg_catalog.now(), removed_by_user_id = p_actor_id
  where id = p_seat_id and school_id = p_school_id and class_id <> p_to_class_id and removed_at is null
  returning student_user_id into v_student;
  if v_student is null then
    return false;
  end if;
  -- one who already sits there keeps that seat
  insert into public.school_seats (school_id, class_id, student_user_id)
  values (p_school_id, p_to_class_id, v_student)
  on conflict do nothing;
  return true;
end;
$$;

revoke all on function public.set_school_time(uuid, date, boolean) from public, anon, authenticated;
revoke all on function public.close_school(uuid) from public, anon, authenticated;
revoke all on function public.reopen_school_class(uuid, uuid) from public, anon, authenticated;
revoke all on function public.move_school_student(uuid, uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.set_school_time(uuid, date, boolean) to service_role;
grant execute on function public.close_school(uuid) to service_role;
grant execute on function public.reopen_school_class(uuid, uuid) to service_role;
grant execute on function public.move_school_student(uuid, uuid, uuid, uuid) to service_role;
