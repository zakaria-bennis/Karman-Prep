-- The video of each tutoring session held in Karman's own Zoom (src/lib/recordings).
--   session_recordings   one row a session, made once it is over.
--     booking_id         a private session, or
--     session_id         a class, whose video is only deleted from Zoom, never copied.
--     state              making: not copied yet. ready: our copy is whole. none: there was no recording.
--                        gone: nothing of ours is kept. elsewhere: held in a Zoom that is not Karman's.
--     parts              ready only: each file's length in seconds and size in bytes, in order.
--     zoom_uuids         the recordings in Zoom it came from, and zoom_left whether they still are there.
--     delete_after       3 months after the session: our copy goes then.
--     tries, problem     what went wrong last, for the founder's Today; it is tried again every hour.
-- Holds no names. Read and written by the server (service role) only.
--
-- Safe beside the code that is live before the next deploy: a new table it does not know. The new code
-- without it: nothing is copied or shown, as with the switch off.
-- Rollback: supabase/rollbacks/20261231150000_session_recordings.down.sql
create table if not exists public.session_recordings (
  id uuid primary key default gen_random_uuid(),
  -- a row whose session is deleted stays until its files are
  booking_id uuid unique references public.bookings (id) on delete set null,
  session_id uuid unique references public.sessions (id) on delete set null,
  state text not null default 'making'
    check (state in ('making', 'ready', 'none', 'gone', 'elsewhere')),
  parts jsonb not null default '[]'::jsonb check (jsonb_typeof(parts) = 'array'),
  zoom_uuids text[] not null default '{}',
  zoom_left boolean not null default false,
  delete_after timestamptz not null,
  tries integer not null default 0,
  problem text,
  problem_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(booking_id, session_id) <= 1)
);
create index if not exists session_recordings_open_idx
  on public.session_recordings (created_at) where state = 'making' or zoom_left;
create index if not exists session_recordings_ready_idx
  on public.session_recordings (delete_after) where state = 'ready';

alter table public.session_recordings enable row level security;
revoke all on public.session_recordings from anon, authenticated;

comment on table public.session_recordings is 'The video of each session, copied from Zoom. Server only.';
