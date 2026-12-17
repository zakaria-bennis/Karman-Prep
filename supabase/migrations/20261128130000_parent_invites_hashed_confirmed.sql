-- ============================================================
-- A student's invite to a parent: hashed, and confirmed by the student (2026-11-28)
--
-- Before this, parent_invites kept the raw link token and the raw 8-letter code, and an adult who
-- opened the link (or typed the code) was linked to the student at once. Now:
--   1. Only SHA-256 hashes of the token and the code are kept. Existing rows are hashed in place,
--      then their raw values are erased, so links and codes already sent keep working until they
--      expire (14 days) or are used. A CHECK stops raw values from ever being stored again.
--   2. Opening the link or typing the code only "claims" the invite for that adult
--      (claimed_by_user_id). Nothing is linked and the adult sees nothing of the student until the
--      student, in their own Settings, sees the adult's name and email and says yes
--      (confirm_parent_invite) or no (declined_at).
--   3. parent_code_attempts records wrong codes, so typed codes can be limited per account and
--      across the site.
-- The threat model is at the top of src/lib/parent/invites.ts.
--
-- Between merging this and deploying the code that goes with it, the live site cannot make or
-- accept these invites (the old code writes raw values, which the CHECK refuses). Deploy right
-- after merging.
-- ============================================================

ALTER TABLE public.parent_invites
  ADD COLUMN IF NOT EXISTS token_hash          text,
  ADD COLUMN IF NOT EXISTS code_hash           text,
  ADD COLUMN IF NOT EXISTS claimed_by_user_id  uuid REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS claimed_at          timestamptz,
  ADD COLUMN IF NOT EXISTS declined_at         timestamptz;

ALTER TABLE public.parent_invites ALTER COLUMN token DROP NOT NULL;
ALTER TABLE public.parent_invites ALTER COLUMN code  DROP NOT NULL;

UPDATE public.parent_invites
   SET token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex')
 WHERE token IS NOT NULL AND token_hash IS NULL;
UPDATE public.parent_invites
   SET code_hash = encode(sha256(convert_to(code, 'UTF8')), 'hex')
 WHERE code IS NOT NULL AND code_hash IS NULL;
UPDATE public.parent_invites SET token = NULL, code = NULL
 WHERE token IS NOT NULL OR code IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_invites_hashed_only') THEN
    ALTER TABLE public.parent_invites ADD CONSTRAINT parent_invites_hashed_only CHECK (
      token IS NULL AND code IS NULL
      AND token_hash ~ '^[0-9a-f]{64}$' AND code_hash ~ '^[0-9a-f]{64}$'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_invites_claim_pair') THEN
    ALTER TABLE public.parent_invites ADD CONSTRAINT parent_invites_claim_pair
      CHECK ((claimed_by_user_id IS NULL) = (claimed_at IS NULL));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'parent_invites_one_ending') THEN
    ALTER TABLE public.parent_invites ADD CONSTRAINT parent_invites_one_ending
      CHECK (num_nonnulls(accepted_at, declined_at, revoked_at) <= 1);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS parent_invites_token_hash_key ON public.parent_invites (token_hash);
CREATE UNIQUE INDEX IF NOT EXISTS parent_invites_code_hash_key  ON public.parent_invites (code_hash);
CREATE INDEX IF NOT EXISTS parent_invites_claimed_idx
  ON public.parent_invites (claimed_by_user_id) WHERE claimed_by_user_id IS NOT NULL;

-- Wrong codes typed in the parent portal, for the limits in src/lib/parent/invite-core.ts.
CREATE TABLE IF NOT EXISTS public.parent_code_attempts (
  id          uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid         NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at  timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS parent_code_attempts_user_idx
  ON public.parent_code_attempts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS parent_code_attempts_time_idx
  ON public.parent_code_attempts (created_at DESC);

ALTER TABLE public.parent_code_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.parent_code_attempts FROM anon, authenticated;

-- The student says yes to the adult who claimed their invite. Spends the invite and links the two
-- in one transaction, with the invite row locked. Returns one word:
--   'linked'     done
--   'missing'    no such invite, or it is not this student's
--   'unclaimed'  nobody has opened it yet
--   'closed'     already accepted, declined or cancelled
--   'expired'    past its expiry
--   'role'       the student is not a student account, or the adult is not a parent account
--   'full'       the student already has the most parents allowed
CREATE OR REPLACE FUNCTION public.confirm_parent_invite(
  p_invite_id        uuid,
  p_student_user_id  uuid,
  p_max_parents      integer
)
RETURNS TABLE (outcome text, linked_parent_id uuid)
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  inv     public.parent_invites%ROWTYPE;
  s_role  text;
  p_role  text;
  others  integer;
BEGIN
  SELECT * INTO inv FROM public.parent_invites WHERE id = p_invite_id FOR UPDATE;
  IF NOT FOUND OR inv.student_user_id <> p_student_user_id THEN
    RETURN QUERY SELECT 'missing'::text, NULL::uuid; RETURN;
  END IF;
  IF inv.accepted_at IS NOT NULL OR inv.declined_at IS NOT NULL OR inv.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'closed'::text, NULL::uuid; RETURN;
  END IF;
  IF inv.expires_at <= now() THEN
    RETURN QUERY SELECT 'expired'::text, NULL::uuid; RETURN;
  END IF;
  IF inv.claimed_by_user_id IS NULL THEN
    RETURN QUERY SELECT 'unclaimed'::text, NULL::uuid; RETURN;
  END IF;
  SELECT role INTO s_role FROM public.users WHERE id = p_student_user_id;
  SELECT role INTO p_role FROM public.users WHERE id = inv.claimed_by_user_id;
  IF s_role IS DISTINCT FROM 'student' OR p_role IS DISTINCT FROM 'parent' THEN
    RETURN QUERY SELECT 'role'::text, NULL::uuid; RETURN;
  END IF;
  PERFORM 1 FROM public.users WHERE id = p_student_user_id FOR UPDATE;
  SELECT count(*) INTO others FROM public.parent_student_links l
   WHERE l.student_user_id = p_student_user_id AND l.parent_user_id <> inv.claimed_by_user_id;
  IF others >= p_max_parents THEN
    RETURN QUERY SELECT 'full'::text, NULL::uuid; RETURN;
  END IF;

  UPDATE public.parent_invites
     SET accepted_at = now(), accepted_by_user_id = inv.claimed_by_user_id
   WHERE id = inv.id;
  INSERT INTO public.parent_student_links (parent_user_id, student_user_id)
  VALUES (inv.claimed_by_user_id, p_student_user_id)
  ON CONFLICT DO NOTHING;
  RETURN QUERY SELECT 'linked'::text, inv.claimed_by_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_parent_invite(uuid, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_parent_invite(uuid, uuid, integer) TO service_role;
