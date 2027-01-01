-- A closed class that opens again brings back the students who sat in it when it closed
-- (20261231230000_school_time.sql). One of them may sit in another school by then: that student stays there, and the
-- class's code brings them back if they want it. Same name, same arguments, same answer, so the code that is live
-- keeps working with it. Undo: supabase/rollbacks/20270101040000_reopen_keeps_other_school.down.sql.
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
  perform 1 from public.schools where id = p_school_id for no key update;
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

  -- close_school_class removes its seats at the very moment it closes the class. Whoever left the school since is
  -- known by their last way out: a class that closed with them in it, or a teacher who took them off. One who has
  -- joined another school since, and sits there, stays there: this class's code brings them back if they want it
  with back as (
    update public.school_seats as t
    set removed_at = null, removed_by_user_id = null
    where t.class_id = p_class_id and t.removed_at = v_closed
      and (
        exists (
          select 1 from public.school_seats as now_in
          where now_in.school_id = p_school_id and now_in.student_user_id = t.student_user_id
            and now_in.removed_at is null
        )
        or not exists (
          select 1 from public.school_seats as away
          where away.school_id <> p_school_id and away.student_user_id = t.student_user_id
            and away.removed_at is null and away.joined_at > v_closed
        )
        and coalesce((
          select l.removed_at is not distinct from c.archived_at
          from public.school_seats as l
          join public.school_classes as c on c.id = l.class_id
          where l.school_id = p_school_id and l.student_user_id = t.student_user_id and l.removed_at > v_closed
          order by l.removed_at desc
          limit 1
        ), true)
      )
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

revoke all on function public.reopen_school_class(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reopen_school_class(uuid, uuid) to service_role;
