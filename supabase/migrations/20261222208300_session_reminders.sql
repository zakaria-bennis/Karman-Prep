-- The email the day before a 1:1 session, a class or a workshop (src/lib/session-reminders). One row a
-- person and a session's start in the log, which is what keeps it to one email each: a session moved to
-- another time is reminded of again. A row in the stops only for someone who pressed "Stop these emails".
--
-- Safe beside the code that is live before the next deploy: two new tables it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222208300_session_reminders.down.sql

CREATE TABLE IF NOT EXISTS public.session_reminder_log (
  user_id uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  -- 'booking:<id>', 'class:<id>' or 'event:<id>'
  item text NOT NULL,
  starts_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item, starts_at)
);
CREATE INDEX IF NOT EXISTS session_reminder_log_starts_idx ON public.session_reminder_log (starts_at);

CREATE TABLE IF NOT EXISTS public.session_reminder_stops (
  user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- the server reads and writes them; no browser does
ALTER TABLE public.session_reminder_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_reminder_stops ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.session_reminder_log FROM anon, authenticated;
REVOKE ALL ON TABLE public.session_reminder_stops FROM anon, authenticated;
