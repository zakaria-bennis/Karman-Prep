-- What a student, or their parent, asks the tutor to work on when they book a Private session, and their
-- line to the tutor. The booking screen has asked for both since November and kept neither: the tutor never
-- saw them.
--
-- `bookings` is read and written only by the server with the service role, so nothing changes for the
-- browser's roles.
--
-- Safe beside the code that is live before the next deploy: two new columns with defaults it never names.
-- Rollback: supabase/rollbacks/20261223140000_booking_work_on.down.sql
alter table public.bookings
  add column if not exists work_on text[] not null default '{}',
  add column if not exists note text;
alter table public.bookings drop constraint if exists bookings_work_on_short;
alter table public.bookings
  add constraint bookings_work_on_short check (cardinality(work_on) <= 6);
alter table public.bookings drop constraint if exists bookings_note_short;
alter table public.bookings
  add constraint bookings_note_short check (note is null or char_length(note) <= 200);
comment on column public.bookings.work_on is 'What the family asked to work on: skill names, pacing or an exam review.';
comment on column public.bookings.note is 'The family''s line to the tutor, shown on the student''s page.';
