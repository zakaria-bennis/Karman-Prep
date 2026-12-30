-- Undoes 20261230080000_settings_repairs.sql. Put the older code live first. The schools' contact names and
-- emails are deleted. The rows in session_reminder_stops stay: they are people who said no to an email.
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.schools
  DROP COLUMN IF EXISTS contact_name,
  DROP COLUMN IF EXISTS contact_email;
