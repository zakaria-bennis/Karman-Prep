-- Undoes 20261222208300_session_reminders.sql. Take SESSION_REMINDERS off first. It forgets who stopped
-- the reminders, so keep a copy of session_reminder_stops if they may come back.
DROP TABLE IF EXISTS public.session_reminder_log;
DROP TABLE IF EXISTS public.session_reminder_stops;
