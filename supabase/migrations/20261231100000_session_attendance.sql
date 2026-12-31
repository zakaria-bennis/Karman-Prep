-- Who was in a session's Zoom room, and what became of the session (src/lib/attendance).
--   session_visits       one row for each thing Zoom told us: who came in, left, or waited at the door.
--     who                the student, the tutor, someone else, or the room itself (it closed).
--     at                 when, by Zoom's clock. The same message twice is one row.
--   session_attendance   one row a session, once it is over.
--     outcome            held; missed (the student never came); tutor_absent (the tutor never came);
--                        unclear (the founder decides); not_held (he gave the hour back).
--     why                a short code for the reason (src/lib/attendance/rules.ts).
--     settled_at         null while it waits on the founder.
-- No names are kept, only times. Read and written by the server (service role) only.
--
-- Safe beside the code that is live before the next deploy: two new tables it does not know. The new code
-- without them: Zoom's messages are refused and sent again later, no session is decided, and every screen
-- shows sessions as before.
-- Rollback: supabase/rollbacks/20261231100000_session_attendance.down.sql
create table if not exists public.session_visits (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  who text not null check (who in ('student', 'tutor', 'other', 'room')),
  what text not null check (what in ('in', 'out', 'wait')),
  at timestamptz not null,
  primary key (booking_id, who, what, at)
);

create table if not exists public.session_attendance (
  booking_id uuid primary key references public.bookings (id) on delete cascade,
  outcome text not null
    check (outcome in ('held', 'missed', 'tutor_absent', 'unclear', 'not_held')),
  why text,
  decided_at timestamptz not null default now(),
  settled_at timestamptz
);
create index if not exists session_attendance_waiting_idx
  on public.session_attendance (decided_at) where settled_at is null;

alter table public.session_visits enable row level security;
alter table public.session_attendance enable row level security;
revoke all on public.session_visits from anon, authenticated;
revoke all on public.session_attendance from anon, authenticated;

comment on table public.session_visits is 'What Zoom said of who was in a session''s room. Server only.';
comment on table public.session_attendance is 'What became of each finished session. Server only.';
