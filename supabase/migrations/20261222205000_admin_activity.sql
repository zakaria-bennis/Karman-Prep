-- What the founder did in the admin portal (founder, 2026-12-22): one line for each thing settled,
-- changed or called off, in plain words. Today reads it for two things: a call, a failed payment or a
-- tutor marked done leaves the list, and the ring counts what was settled that day.
--
-- `subject` names what it was about ("call:<lead id>", "workshop:<event id>", "remix:<remix id>").
-- The portal works without this table too: writing to it never fails the action it records
-- (src/lib/admin/portal/activity.ts).
--
-- Safe beside the code that is live before the next deploy: a new table it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222205000_admin_activity.down.sql

CREATE TABLE IF NOT EXISTS public.admin_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  at timestamptz NOT NULL DEFAULT now(),
  admin_id uuid REFERENCES public.users (id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 60),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 200),
  words text NOT NULL CHECK (char_length(words) BETWEEN 1 AND 300)
);
CREATE INDEX IF NOT EXISTS admin_activity_at_idx ON public.admin_activity (at DESC);
CREATE INDEX IF NOT EXISTS admin_activity_subject_idx
  ON public.admin_activity (action, subject, at DESC);

-- the server reads and writes it; no browser does
ALTER TABLE public.admin_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_activity FROM anon, authenticated;
