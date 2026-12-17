-- "Possible academic dishonesty detected" on the tutor's student page and roster (founder,
-- 2026-12-16). Two server-only tables, additive, service role only: tutors reach them through
-- server actions that check they teach the student (src/app/tutor/_portal/dishonesty-actions.ts).
-- Nothing here changes a grade, a level, a score or access, and nothing is shown to the student or
-- a parent.
-- Rollback: supabase/rollbacks/20261217060000_integrity.down.sql

-- One saved result per student, so the roster reads one row a student and never runs the check
-- (src/lib/integrity/saved.ts). Written whole, in one upsert, only after a check has finished.
-- `evidence` holds the kinds and question ids behind a flag, never a classmate. A row from an
-- older `rule_version`, older than the 30 days shown, or not confirmed by a check in two days,
-- shows nothing. `look_started_at` is written before each check reads anything: a row whose check
-- began after it was saved (still running, or failed) shows nothing.
CREATE TABLE IF NOT EXISTS public.integrity_results (
  student_id text PRIMARY KEY,
  flagged boolean NOT NULL,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(evidence) = 'array'),
  latest_at timestamptz,
  newest_seen timestamptz NOT NULL,
  rule_version smallint NOT NULL,
  computed_at timestamptz NOT NULL,
  checked_at timestamptz NOT NULL,
  look_started_at timestamptz,
  CHECK (flagged = (latest_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS integrity_results_checked_idx
  ON public.integrity_results (checked_at);
ALTER TABLE public.integrity_results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.integrity_results FROM anon, authenticated;
COMMENT ON TABLE public.integrity_results IS
  'Possible academic dishonesty: one saved result a student, for the roster. Server only.';

-- "Not an issue": one row a dismissal, never overwritten: who dismissed it, when, and the newest
-- evidence they had looked at (`through`). A dismissal hides the card only for the person who made
-- it, until something newer than `through` comes in, so one tutor cannot hide it from another
-- tutor or from an admin; an admin sees every dismissal, by whom and when. A dismissal is always of
-- a saved result (the card that shows the button saves it first), which lets the roster read both
-- in one query.
CREATE TABLE IF NOT EXISTS public.integrity_dismissals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id text NOT NULL REFERENCES public.integrity_results (student_id),
  through timestamptz NOT NULL,
  dismissed_by uuid REFERENCES public.users (id) ON DELETE SET NULL,
  dismissed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS integrity_dismissals_student_idx
  ON public.integrity_dismissals (student_id, dismissed_at DESC);

-- never overwritten: a row's student, evidence time and moment stay as written (removing a user
-- may still clear dismissed_by, through the foreign key)
CREATE OR REPLACE FUNCTION public.integrity_dismissals_keep()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.student_id IS DISTINCT FROM OLD.student_id
    OR NEW.through IS DISTINCT FROM OLD.through
    OR NEW.dismissed_at IS DISTINCT FROM OLD.dismissed_at
    OR (NEW.dismissed_by IS NOT NULL AND NEW.dismissed_by IS DISTINCT FROM OLD.dismissed_by) THEN
    RAISE EXCEPTION 'integrity_dismissals rows are never overwritten';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS integrity_dismissals_keep ON public.integrity_dismissals;
CREATE TRIGGER integrity_dismissals_keep
  BEFORE UPDATE ON public.integrity_dismissals
  FOR EACH ROW EXECUTE FUNCTION public.integrity_dismissals_keep();

ALTER TABLE public.integrity_dismissals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.integrity_dismissals FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.integrity_dismissals_keep() FROM PUBLIC, anon, authenticated;
COMMENT ON TABLE public.integrity_dismissals IS
  'Possible academic dishonesty: one row a "Not an issue", never overwritten. Server only.';
