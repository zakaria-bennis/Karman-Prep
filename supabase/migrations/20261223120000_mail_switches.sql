-- The switch beside each email in Admin, Emails, and what went out (src/lib/mail/post.ts).
--   mail_switches  one row an email the founder has touched; no row means off
--   mail_log       one row an email sent to one person; its key keeps it to one each
--   mail_stops     who pressed "Stop these emails" in one that can be stopped
--
-- Safe beside the code that is live before the next deploy: three new tables it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261223120000_mail_switches.down.sql

CREATE TABLE IF NOT EXISTS public.mail_switches (
  mail text PRIMARY KEY,
  is_on boolean NOT NULL DEFAULT false,
  -- nothing from before this moment is written about
  changed_at timestamptz NOT NULL DEFAULT now(),
  changed_by uuid REFERENCES public.users (id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.mail_log (
  key text PRIMARY KEY,
  mail text NOT NULL,
  user_id uuid REFERENCES public.users (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mail_log_mail_idx ON public.mail_log (mail, created_at DESC);
CREATE INDEX IF NOT EXISTS mail_log_user_idx ON public.mail_log (user_id);

CREATE TABLE IF NOT EXISTS public.mail_stops (
  user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- the server reads and writes them; no browser does
ALTER TABLE public.mail_switches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_stops ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mail_switches FROM anon, authenticated;
REVOKE ALL ON TABLE public.mail_log FROM anon, authenticated;
REVOKE ALL ON TABLE public.mail_stops FROM anon, authenticated;
