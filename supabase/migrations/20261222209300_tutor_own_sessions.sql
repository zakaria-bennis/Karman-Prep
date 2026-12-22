-- An outside tutor's own sessions (the Tutor affiliate plan; founder, 2026-12-22: "it should mainly be the
-- next session, and the click to join button should be there as well"). Karman tutors' sessions are
-- `bookings`: paid hours, booked by the family, that feed pay and attendance. These are none of that: the
-- tutor says when they meet a student, both see it with its Zoom link, and the status is written from
-- Zoom's transcript when it comes. Kept apart so no outside session is ever counted as a paid one.
--
-- Read and written only by the server with the service role (own-sessions.ts checks the student is on the
-- tutor's code first), so RLS is on with no policies and the browser's roles hold nothing. The transcript
-- never leaves the server.
--
-- Safe beside the code that is live before the next deploy: a new table it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222209300_tutor_own_sessions.down.sql
create table if not exists public.tutor_own_sessions (
  id uuid primary key default gen_random_uuid(),
  tutor_user_id uuid not null references public.users(id) on delete cascade,
  student_user_id uuid not null references public.users(id) on delete cascade,
  starts_at timestamptz not null,
  minutes integer not null check (minutes between 15 and 240),
  -- null: the tutor's personal link (tutor_settings.zoom_link) is used. The tutor joins by it too: Zoom
  -- knows its own host, and the host link it hands out stops working within hours
  join_url text check (join_url is null or char_length(join_url) <= 1000),
  canceled_at timestamptz,
  transcript text check (transcript is null or char_length(transcript) <= 200000),
  zoom_meeting_uuid text,
  -- the status, written once from the transcript; claimed before it is written, so never twice
  status_text text check (status_text is null or char_length(status_text) <= 8000),
  status_written_at timestamptz,
  status_sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (tutor_user_id <> student_user_id)
);
create unique index if not exists tutor_own_sessions_one_at_a_time
  on public.tutor_own_sessions (tutor_user_id, student_user_id, starts_at) where canceled_at is null;
create index if not exists tutor_own_sessions_student_idx
  on public.tutor_own_sessions (student_user_id, starts_at);
-- one recording belongs to one session
create unique index if not exists tutor_own_sessions_recording
  on public.tutor_own_sessions (tutor_user_id, zoom_meeting_uuid) where zoom_meeting_uuid is not null;
alter table public.tutor_own_sessions enable row level security;
revoke all on public.tutor_own_sessions from anon, authenticated;
comment on table public.tutor_own_sessions
  is 'When an outside tutor meets a student on their code. Server only. Never a paid Karman session.';
