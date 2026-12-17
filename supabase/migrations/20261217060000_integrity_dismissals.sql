-- "Not an issue" on the tutor's "Possible academic dishonesty detected" card (founder, 2026-12-16).
-- One row a dismissal, never overwritten: who dismissed it, when, and the newest evidence they had
-- looked at (`through`). A dismissal hides the card only for the person who made it, until
-- something newer than `through` comes in, so one tutor cannot hide it from another tutor or from
-- an admin; an admin sees every dismissal, by whom and when. Nothing here changes a grade, a
-- level, a score or access, and nothing is shown to the student or a parent. Additive. Service
-- role only: tutors reach it through server actions that check they teach the student
-- (src/app/tutor/_portal/dishonesty-actions.ts).
-- Rollback: supabase/rollbacks/20261217060000_integrity_dismissals.down.sql
CREATE TABLE IF NOT EXISTS public.integrity_dismissals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id text NOT NULL,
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
