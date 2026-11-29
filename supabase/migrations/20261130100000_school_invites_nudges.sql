-- ============================================================
-- School portal rebuild (2026-11-30).
--
-- school_invites: a school admin invites a teacher (or another admin) by email. The invite is
-- taken up the first time someone signed in with that email opens /school
-- (src/lib/school/access.ts), which adds their school_members row. An admin may revoke it first.
--
-- school_nudges: a teacher's reminder to a student who has not practiced or not finished an
-- assignment. One row per student per nudge, so the portal can keep it to one a day and show
-- "Nudged today".
--
-- Additive and safe to run twice. Service role only, like every other school table.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.school_invites (
  id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id           uuid         NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  email               text         NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254),
  role                text         NOT NULL DEFAULT 'teacher' CHECK (role IN ('admin', 'teacher')),
  invited_by_user_id  uuid         REFERENCES public.users(id) ON DELETE SET NULL,
  created_at          timestamptz  NOT NULL DEFAULT now(),
  accepted_at         timestamptz,
  accepted_user_id    uuid         REFERENCES public.users(id) ON DELETE SET NULL,
  revoked_at          timestamptz
);

-- one open invite per email per school
CREATE UNIQUE INDEX IF NOT EXISTS school_invites_open_key
  ON public.school_invites (school_id, lower(email))
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE INDEX IF NOT EXISTS school_invites_email_idx
  ON public.school_invites (lower(email))
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS public.school_nudges (
  id                uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id         uuid         NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_id          uuid         REFERENCES public.school_classes(id) ON DELETE CASCADE,
  assignment_id     uuid         REFERENCES public.school_assignments(id) ON DELETE CASCADE,
  student_user_id   uuid         NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  sent_by_user_id   uuid         REFERENCES public.users(id) ON DELETE SET NULL,
  created_at        timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS school_nudges_student_idx
  ON public.school_nudges (student_user_id, created_at DESC);

ALTER TABLE public.school_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_nudges  ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.school_invites, public.school_nudges FROM anon, authenticated;
