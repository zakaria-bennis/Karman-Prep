-- A Karman tutor asks Karman to move a Private session, with the time they suggest, and only the founder
-- moves it (founder, 2026-12-30). One row an ask; asking again before he answers changes the time on it.
--   from_start    when the session was when they asked. Once the session has another time, the ask is over.
--   to_start      the time they suggest.
--   outcome       'moved', or 'kept' when he left it where it was; null while it waits.
-- No words are kept, only times. Read and written by the server (service role) only.
--
-- Safe beside the code that is live before the next deploy: a new table it does not know. The new code
-- without it: a tutor's ask says it didn't go through, and Today says the session moves didn't load.
-- Rollback: supabase/rollbacks/20261230100000_session_move_asks.down.sql
create table if not exists public.session_move_asks (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  tutor_id uuid not null references public.users (id) on delete cascade,
  from_start timestamptz not null,
  to_start timestamptz not null,
  outcome text check (outcome in ('moved', 'kept')),
  asked_at timestamptz not null default now(),
  settled_at timestamptz,
  constraint session_move_asks_settled check ((outcome is null) = (settled_at is null))
);

create unique index if not exists session_move_asks_one_open
  on public.session_move_asks (booking_id) where outcome is null;
create index if not exists session_move_asks_tutor_idx
  on public.session_move_asks (tutor_id, asked_at);

alter table public.session_move_asks enable row level security;
revoke all on public.session_move_asks from anon, authenticated;

comment on table public.session_move_asks is
  'Karman tutors asking the founder to move a Private session. Server only.';
