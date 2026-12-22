-- Where a student is in each lesson (founder, 2026-12-22: "progress is kept after every rule"): the step
-- they left on, the parts they have been through, and whether they finished it. A rule can be taught in
-- two lessons; its part has one id, so doing it in one counts in both. The lessons themselves are in the
-- code (src/lib/lessons/).
--
-- Safe beside the code that is live before the next deploy: a new table it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222203001_lesson_progress.down.sql

CREATE TABLE IF NOT EXISTS public.lesson_progress (
  user_id uuid NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  lesson_id text NOT NULL CHECK (lesson_id ~ '^[a-z0-9-]{1,80}$'),
  place text CHECK (place ~ '^[a-z0-9-]{1,60}:[0-9]{1,3}$'),
  parts text[] NOT NULL DEFAULT '{}' CHECK (cardinality(parts) <= 40),
  done_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

-- the server reads and writes it for the signed-in student; no browser does
ALTER TABLE public.lesson_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lesson_progress FROM anon, authenticated;
