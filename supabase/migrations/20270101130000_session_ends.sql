-- When a tutor ended a Private session in Karman (src/lib/attendance/ended.ts), so that it is over on every page and
-- not only in the browser they pressed End session in. Taken away when they come back in. What became of the session,
-- its hours and its pay never read it: they go by Zoom's record and the planned time.
--
-- Safe beside the code that is live before the next deploy: a new table it does not know. The new code without it
-- reads every session by its planned time, as before.
-- Rollback: supabase/rollbacks/20270101130000_session_ends.down.sql
set lock_timeout = '5s';
create table if not exists public.session_ends (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  ended_at timestamptz not null
);
alter table public.session_ends enable row level security;
revoke all on public.session_ends from anon, authenticated;
grant select, insert, update, delete on public.session_ends to service_role;
comment on table public.session_ends is 'When the tutor ended a session. Server only.';
reset lock_timeout;
