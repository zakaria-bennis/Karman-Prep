-- Who was in the Zoom room of a class or a workshop, and what became of it (founder, 2027-01-01: attendance is taken
-- by Zoom, not by the tutor). The same as session_visits and session_attendance are for a Private session
-- (20261231100000), for a room with several students in it (src/lib/attendance/rooms.ts).
--   room_visits     one row for each thing Zoom told us: who came in, left, or waited at the door. The same message
--                   twice is one row. No names are kept: someone we don't know is "other".
--   room_outcomes   what became of each class and workshop, once it is over, and of a student in a class (student_user_id)
--                   only when Zoom's record leaves it unclear. settled_at is null while it waits on an admin.
-- Who came to a class is still kept in class_attendance, and that it was held in sessions.held_at or workshop_held.
-- Read and written by the server (service role) only.
--
-- Safe beside the code that is live before the next deploy: two new tables it does not know. The new code without
-- them: Zoom's messages are refused and sent again later, and no class or workshop is decided.
-- Rollback: supabase/rollbacks/20270102030000_room_attendance.down.sql
set lock_timeout = '5s';
create table if not exists public.room_visits (
  id bigint generated always as identity primary key,
  session_id uuid references public.sessions (id) on delete cascade,
  event_id uuid references public.live_events (id) on delete cascade,
  who text not null check (who in ('person', 'other', 'room')),
  user_id uuid references public.users (id) on delete cascade,
  what text not null check (what in ('in', 'out', 'wait')),
  at timestamptz not null,
  check (num_nonnulls(session_id, event_id) = 1),
  check ((who = 'person') = (user_id is not null)),
  constraint room_visits_once
    unique nulls not distinct (session_id, event_id, who, user_id, what, at)
);
create index if not exists room_visits_event_idx
  on public.room_visits (event_id) where event_id is not null;
create index if not exists room_visits_user_idx
  on public.room_visits (user_id) where user_id is not null;

create table if not exists public.room_outcomes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.sessions (id) on delete cascade,
  event_id uuid references public.live_events (id) on delete cascade,
  student_user_id uuid references public.users (id) on delete cascade,
  outcome text not null
    check (outcome in ('held', 'missed', 'tutor_absent', 'unclear', 'not_held')),
  why text,
  led_by_user_id uuid references public.users (id) on delete set null,
  decided_at timestamptz not null default now(),
  settled_at timestamptz,
  by_admin boolean not null default false,
  check (num_nonnulls(session_id, event_id) = 1),
  check (student_user_id is null or session_id is not null),
  constraint room_outcomes_once unique nulls not distinct (session_id, event_id, student_user_id)
);
create index if not exists room_outcomes_event_idx
  on public.room_outcomes (event_id) where event_id is not null;
create index if not exists room_outcomes_student_idx
  on public.room_outcomes (student_user_id) where student_user_id is not null;
create index if not exists room_outcomes_led_by_idx
  on public.room_outcomes (led_by_user_id) where led_by_user_id is not null;
create index if not exists room_outcomes_waiting_idx
  on public.room_outcomes (decided_at) where settled_at is null;

alter table public.room_visits enable row level security;
alter table public.room_outcomes enable row level security;
revoke all on public.room_visits from anon, authenticated;
revoke all on public.room_outcomes from anon, authenticated;
grant select, insert, update, delete on public.room_visits, public.room_outcomes to service_role;
comment on table public.room_visits is
  'What Zoom said of who was in the room of a class or a workshop. Server only.';
comment on table public.room_outcomes is
  'What became of each finished class and workshop, and of a student it leaves unclear. Server only.';
comment on column public.sessions.held_at is
  'When this class was found held: by Zoom''s record, or an admin. Set once.';
reset lock_timeout;
