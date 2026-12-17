-- "Not an issue" on the tutor's "Possible academic dishonesty detected" card (founder, 2026-12-16).
-- One row a student: the newest evidence a tutor or an admin has already looked at and dismissed.
-- The card stays away until something newer than `through` comes in. Nothing here changes a grade,
-- a level, a score or access, and nothing is shown to the student or a parent. Additive and
-- idempotent. Service role only: tutors reach it through a server action that checks they teach
-- the student (src/app/tutor/_portal/dishonesty-actions.ts).
-- Rollback: supabase/rollbacks/20261217060000_integrity_dismissals.down.sql
CREATE TABLE IF NOT EXISTS public.integrity_dismissals (
  student_id text PRIMARY KEY,
  through timestamptz NOT NULL,
  dismissed_by uuid REFERENCES public.users (id) ON DELETE SET NULL,
  dismissed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.integrity_dismissals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.integrity_dismissals FROM anon, authenticated;
COMMENT ON TABLE public.integrity_dismissals IS
  'Possible academic dishonesty: dismissed up to this time by a tutor or admin. Server only.';
