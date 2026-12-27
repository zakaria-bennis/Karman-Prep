-- A photo of paper work (founder, 2026-12-25; src/lib/quiz/check-work/by-phone.ts).
--
-- work_photo_codes: the code a student's computer shows and their phone scans. Only the code's fingerprint is
-- kept, with which question it is for and, once the photo has been read, what was found, until the computer
-- picks it up. The photo itself is never kept. A row lasts a quarter of an hour; the daily job deletes it.
--
-- student_notes.source: a note may now come from the student's own work ("Check my work").
--
-- Safe beside the code that is live before the next deploy: a new table it does not use, and one more
-- allowed value it never writes. Rollback: supabase/rollbacks/20261225190000_work_photo_codes.down.sql
create table if not exists public.work_photo_codes (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  code_hash text not null unique check (char_length(code_hash) = 64),
  about jsonb not null check (jsonb_typeof(about) = 'object'),
  state text not null default 'waiting' check (state in ('waiting', 'open', 'reading', 'done')),
  result jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists work_photo_codes_student on public.work_photo_codes (student_id);
create index if not exists work_photo_codes_expires on public.work_photo_codes (expires_at);
alter table public.work_photo_codes enable row level security;
revoke all on public.work_photo_codes from anon, authenticated;
comment on table public.work_photo_codes
  is 'Codes a phone scans to send a photo of paper work, for a quarter of an hour. Never the photo. Server only.';

alter table public.student_notes drop constraint if exists student_notes_source_check;
alter table public.student_notes
  add constraint student_notes_source_check
  check (source in ('ask', 'say-back', 'session', 'class', 'work'));
