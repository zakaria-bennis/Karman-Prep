-- An outside tutor's own Google or Outlook calendar (founder, 2026-12-28): connected once, every session they
-- add, move or cancel shows in it by itself. One way: Karman writes a calendar of its own there, named Karman,
-- and reads nothing else (src/lib/tutor-calendar/).
--   tutor_calendars         one connection. `sync_at` is when it is next looked at: now after a change (the
--                           triggers below, in the same transaction as the change, so none is ever missed), a
--                           day on when it is up to date, later after a failure, null when the tutor has to
--                           connect again
--   tutor_calendar_events   which session has which event there, and a short hash of what the event says
--
-- Read and written only by the server with the service role: RLS is on with no policies and the browser's roles
-- hold nothing. The tokens are encrypted by the server before they get here (tutor-portal/secrets.ts).
--
-- Safe beside the code that is live before the next deploy: new tables it never reads. The triggers update a
-- connection's row, and there is none until the new code makes one.
-- Rollback: supabase/rollbacks/20261229100000_tutor_calendars.down.sql
create table if not exists public.tutor_calendars (
  id uuid primary key default gen_random_uuid(),
  tutor_user_id uuid not null references public.users(id) on delete cascade,
  provider text not null check (provider in ('google', 'microsoft')),
  account_email text check (account_email is null or char_length(account_email) <= 320),
  token_enc text,
  -- the Karman calendar there, once it is made
  calendar_id text,
  -- again: the tutor has to connect again. leaving: disconnected, its calendar and tokens still to be removed
  state text not null default 'on' check (state in ('on', 'again', 'leaving')),
  -- why it has to be connected again
  why text check (why in ('refused', 'deleted')),
  sync_at timestamptz default now(),
  tries smallint not null default 0,
  -- one run at a time: held until then
  claimed_until timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists tutor_calendars_one_each
  on public.tutor_calendars (tutor_user_id) where state <> 'leaving';
create index if not exists tutor_calendars_tutor on public.tutor_calendars (tutor_user_id);
create index if not exists tutor_calendars_due
  on public.tutor_calendars (sync_at) where sync_at is not null;
alter table public.tutor_calendars enable row level security;
revoke all on public.tutor_calendars from anon, authenticated;
comment on table public.tutor_calendars
  is 'An outside tutor''s own Google or Outlook calendar, written by Karman. Server only.';

create table if not exists public.tutor_calendar_events (
  calendar_row uuid not null references public.tutor_calendars(id) on delete cascade,
  -- no foreign key: a session deleted with its student still has an event to take out
  session_id uuid not null,
  -- null while it is not known whether the event was made
  event_id text,
  hash text,
  starts_at timestamptz not null,
  primary key (calendar_row, session_id)
);
alter table public.tutor_calendar_events enable row level security;
revoke all on public.tutor_calendar_events from anon, authenticated;
comment on table public.tutor_calendar_events
  is 'Which session has which event in the tutor''s calendar. Server only.';

-- A change to a tutor's sessions, personal link or students: their calendar is due now. Once in a transaction,
-- however many sessions it changes.
create or replace function public.tutor_calendar_due() returns trigger
language plpgsql set search_path = '' as $$
declare
  tutor uuid;
begin
  if tg_table_name = 'tutor_affiliate_redemptions' then
    select a.tutor_user_id into tutor from public.tutor_affiliates a
     where a.id = case when tg_op = 'DELETE' then old.affiliate_id else new.affiliate_id end;
  else
    tutor := case when tg_op = 'DELETE' then old.tutor_user_id else new.tutor_user_id end;
  end if;
  update public.tutor_calendars set sync_at = now()
   where tutor_user_id = tutor and state = 'on' and sync_at is distinct from now();
  return null;
end;
$$;
revoke all on function public.tutor_calendar_due() from public, anon, authenticated;

create or replace trigger tutor_calendar_session_added
  after insert or delete on public.tutor_own_sessions
  for each row execute function public.tutor_calendar_due();
create or replace trigger tutor_calendar_session_changed
  after update of starts_at, minutes, canceled_at, join_url on public.tutor_own_sessions
  for each row execute function public.tutor_calendar_due();
create or replace trigger tutor_calendar_link_changed
  after update of zoom_link on public.tutor_settings
  for each row when (old.zoom_link is distinct from new.zoom_link)
  execute function public.tutor_calendar_due();
create or replace trigger tutor_calendar_link_added
  after insert on public.tutor_settings
  for each row when (new.zoom_link is not null)
  execute function public.tutor_calendar_due();
create or replace trigger tutor_calendar_student_joined
  after insert on public.tutor_affiliate_redemptions
  for each row execute function public.tutor_calendar_due();
create or replace trigger tutor_calendar_student_left
  after update of removed_at on public.tutor_affiliate_redemptions
  for each row when (old.removed_at is distinct from new.removed_at)
  execute function public.tutor_calendar_due();

-- Takes the calendars that are due, each for one run at a time. A run that dies gives its place back by itself.
create or replace function public.claim_tutor_calendars(p_tutor uuid, p_limit integer)
returns setof public.tutor_calendars
language sql set search_path = '' as $$
  update public.tutor_calendars c
     set claimed_until = clock_timestamp() + interval '90 seconds'
   where c.id in (
     select d.id from public.tutor_calendars d
      where d.sync_at <= now()
        and (d.claimed_until is null or d.claimed_until < now())
        and (p_tutor is null or d.tutor_user_id = p_tutor)
      order by d.sync_at
      limit p_limit
      for update skip locked)
  returning c.*;
$$;

-- Ends a run. What changed while it ran stays due: `p_saw` is the time it was due when the run began.
create or replace function public.finish_tutor_calendar(
  p_id uuid, p_claim timestamptz, p_saw timestamptz, p_next timestamptz, p_tries integer
) returns void
language sql set search_path = '' as $$
  update public.tutor_calendars
     set claimed_until = null,
         tries = p_tries,
         sync_at = case when sync_at = p_saw then p_next else sync_at end
   where id = p_id and claimed_until = p_claim;
$$;
revoke all on function public.claim_tutor_calendars(uuid, integer) from public, anon, authenticated;
revoke all on function public.finish_tutor_calendar(uuid, timestamptz, timestamptz, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.claim_tutor_calendars(uuid, integer) to service_role;
grant execute on function public.finish_tutor_calendar(uuid, timestamptz, timestamptz, timestamptz, integer)
  to service_role;
