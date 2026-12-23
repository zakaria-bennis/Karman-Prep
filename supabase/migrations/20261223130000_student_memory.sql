-- What Karman remembers about how a student thinks, and the talking tutor (founder, 2026-12-22 and 23).
--
-- student_notes: one short line on one of the 72 skills: the wrong idea behind a miss, a gap, or a skill
-- taught in a session (src/lib/student-memory/notes.ts). It comes from the ask bar, from a student saying an
-- idea back, and from the transcripts of 1:1 sessions and classes. No words of the student's are kept.
-- seen_in holds where it was seen (a question's id, a transcript's id), so reading the same thing twice
-- never counts twice. It goes with the account.
--
-- voice_turns: one row for each spoken question, to count the month's minutes. The recording is never
-- kept. The reply's text stays only until it has been read out, or the day is over.
--
-- session_transcripts: when a transcript was read for notes, so it is read once.
--
-- Safe beside the code that is live before the next deploy: new tables and new empty columns it neither
-- reads nor writes. Rollback: supabase/rollbacks/20261223130000_student_memory.down.sql
create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  student_user_id uuid not null references public.users(id) on delete cascade,
  skill_id text not null check (char_length(skill_id) between 3 and 80),
  kind text not null check (kind in ('mix-up', 'gap', 'taught')),
  note text not null check (char_length(note) between 3 and 160),
  source text not null check (source in ('ask', 'say-back', 'session', 'class')),
  seen_in text[] not null default '{}' check (cardinality(seen_in) between 1 and 50),
  first_on date not null,
  last_on date not null,
  created_at timestamptz not null default now()
);
create index if not exists student_notes_student_idx
  on public.student_notes (student_user_id, last_on desc);
create index if not exists student_notes_seen_idx on public.student_notes using gin (seen_in);
alter table public.student_notes enable row level security;
revoke all on public.student_notes from anon, authenticated;
comment on table public.student_notes
  is 'One line on how a student thinks about one skill. Server only; never shown word for word to a student or a parent.';

create table if not exists public.voice_turns (
  id uuid primary key default gen_random_uuid(),
  -- a row''s place: of several sent at the same moment, only the first ones fit under the limit
  seq bigint generated always as identity,
  student_id text not null,
  day date not null,
  seconds integer not null check (seconds between 0 and 600),
  reply text check (reply is null or char_length(reply) <= 1200),
  created_at timestamptz not null default now()
);
create index if not exists voice_turns_student_idx on public.voice_turns (student_id, day);
create index if not exists voice_turns_day_idx on public.voice_turns (day);
alter table public.voice_turns enable row level security;
revoke all on public.voice_turns from anon, authenticated;

alter table public.session_transcripts add column if not exists read_claimed_at timestamptz;
alter table public.session_transcripts add column if not exists read_at timestamptz;
alter table public.session_transcripts
  add column if not exists read_tries smallint not null default 0;
create index if not exists session_transcripts_unread
  on public.session_transcripts (created_at) where read_at is null;
