-- The last seat of a workshop is given once (reliability A11, 2026-12-22).
--
-- The app counted the saved spots and then added one, in two requests, so two students saving at the
-- same moment both saw one seat left and both got it. live_event_save_spot locks the event's row, so
-- saves for one event go one at a time, and counts and adds in one transaction.
--
-- Returns:
--   'saved'   the spot is this student's (added now, or theirs already)
--   'full'    every seat is taken by someone else: nothing changed
--   'closed'  the event has ended or was called off: nothing changed
--   'missing' no such event: nothing changed
--
-- Additive: no table changes, and the app live before the next deploy never calls it.
-- Rollback: supabase/rollbacks/20261222208000_live_event_seat.down.sql
create or replace function public.live_event_save_spot(p_event uuid, p_user uuid)
returns text
language plpgsql
set search_path = public
as $$
declare
  v_event public.live_events%rowtype;
begin
  if p_event is null or p_user is null then
    raise exception 'bad_input';
  end if;
  -- saves for the same event wait here for each other, then count what the one before added
  select * into v_event from public.live_events where id = p_event for update;
  if not found then
    return 'missing';
  end if;
  if v_event.cancelled_at is not null or v_event.ends_at < now() then
    return 'closed';
  end if;
  if exists (select 1 from public.live_event_rsvps where event_id = p_event and user_id = p_user) then
    return 'saved';
  end if;
  if v_event.capacity is not null
     and (select count(*) from public.live_event_rsvps where event_id = p_event) >= v_event.capacity then
    return 'full';
  end if;
  insert into public.live_event_rsvps (event_id, user_id) values (p_event, p_user);
  return 'saved';
end;
$$;

revoke all on function public.live_event_save_spot(uuid, uuid) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function public.live_event_save_spot(uuid, uuid) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function public.live_event_save_spot(uuid, uuid) from authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function public.live_event_save_spot(uuid, uuid) to service_role';
  end if;
end $$;
