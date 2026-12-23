-- Undoes 20261223120000_student_memory.sql. It deletes every note Karman kept about a student.
drop index if exists public.session_transcripts_unread;
alter table public.session_transcripts drop column if exists read_tries;
alter table public.session_transcripts drop column if exists read_at;
alter table public.session_transcripts drop column if exists read_claimed_at;
drop table if exists public.voice_turns;
drop table if exists public.student_notes;
