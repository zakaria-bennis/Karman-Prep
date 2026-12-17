-- ============================================================
-- School invites expire after 14 days, like parent invites (2026-11-30 review, S6).
--
-- Existing rows get created_at + 14 days, so an old open invite stops working once it is past that.
-- src/lib/school/access.ts refuses an expired invite, and inviting the same email again closes the
-- expired one first (src/app/school/admin-actions.ts).
--
-- Additive and safe to run twice.
-- ============================================================

ALTER TABLE public.school_invites
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

UPDATE public.school_invites
  SET expires_at = created_at + interval '14 days'
  WHERE expires_at IS NULL;

ALTER TABLE public.school_invites
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '14 days'),
  ALTER COLUMN expires_at SET NOT NULL;
