-- The student's daily email (founder, 2026-12-22): at 4 pm in their own time zone, on their study days.
-- A row in the settings only for a student who stopped it; one row a day in the log, which is what keeps
-- it to one email a day. 'skipped' is a day with nothing to say, so it is not looked at again.
--
-- Safe beside the code that is live before the next deploy: two new tables it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222180000_student_daily_email.down.sql

CREATE TABLE IF NOT EXISTS public.student_email_settings (
  student_user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  daily_email boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_daily_email_log (
  student_user_id uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  day date NOT NULL,
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'skipped', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (student_user_id, day)
);
CREATE INDEX IF NOT EXISTS student_daily_email_log_day_idx ON public.student_daily_email_log (day);

-- the server reads and writes them; no browser does
ALTER TABLE public.student_email_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_daily_email_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.student_email_settings FROM anon, authenticated;
REVOKE ALL ON TABLE public.student_daily_email_log FROM anon, authenticated;
