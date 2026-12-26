-- Undo 20261222180000_student_daily_email.sql. Who stopped the email is forgotten with it, so turn
-- STUDENT_DAILY_EMAIL off first.
DROP TABLE IF EXISTS public.student_daily_email_log;
DROP TABLE IF EXISTS public.student_email_settings;
