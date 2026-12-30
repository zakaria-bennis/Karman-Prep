-- Settings (founder, 2026-12-30): a school's contact person, and a student's "Email the day before".
--
--   schools.contact_name, contact_email   who Karman writes to at the school; a school admin fills them in
--   session_reminder_stops                a row for each student who had switched that email off in Settings,
--                                         where the choice was kept but the email never read it
--
-- Safe beside the code that is live before the next deploy: it reads neither new column, and it already obeys
-- session_reminder_stops (the rows only keep the email from people who had said no to it).
-- Rollback: supabase/rollbacks/20261230080000_settings_repairs.down.sql
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS contact_name text CHECK (char_length(contact_name) <= 120),
  ADD COLUMN IF NOT EXISTS contact_email text CHECK (char_length(contact_email) <= 254);

INSERT INTO public.session_reminder_stops (user_id)
SELECT user_id FROM public.student_settings WHERE prefs ->> 'remindEmail' = 'false'
ON CONFLICT (user_id) DO NOTHING;
