-- ============================================================
-- Student invites: a parent invites their student (2026-11-28)
--
-- The other direction of parent_invites (where a student invites a parent). A signed-in parent
-- makes a link for their student; the student makes their account, then says yes or no to being
-- connected. Saying yes writes parent_student_links. The threat model is at the top of
-- src/lib/parent/student-invites.ts.
--
-- Only a SHA-256 hash of the link's token is kept: someone who reads this table (a leaked backup,
-- a log of a query) cannot rebuild a working link from it.
--
-- accept_student_invite() spends the invite and writes the link in one transaction, with the
-- invite row locked, so two tabs (or two people) racing on one link cannot both win.
--
-- Server-only, like the other parent tables: RLS on, no policies, nothing granted to anon or
-- authenticated.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.student_invites (
  id                   uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_user_id       uuid         NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash           text         NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  created_at           timestamptz  NOT NULL DEFAULT now(),
  expires_at           timestamptz  NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at          timestamptz,
  accepted_by_user_id  uuid         REFERENCES public.users(id) ON DELETE SET NULL,
  declined_at          timestamptz,
  revoked_at           timestamptz,
  CHECK (expires_at > created_at),
  CHECK ((accepted_at IS NULL) = (accepted_by_user_id IS NULL)),
  -- an invite ends one way only: accepted, declined or cancelled
  CHECK (num_nonnulls(accepted_at, declined_at, revoked_at) <= 1)
);

CREATE INDEX IF NOT EXISTS student_invites_parent_idx
  ON public.student_invites (parent_user_id, created_at DESC);

ALTER TABLE public.student_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.student_invites FROM anon, authenticated;

-- Spends an open invite and links the parent to the student, all at once. Returns one word:
--   'linked'   done (or the two were already linked: the invite is still spent)
--   'missing'  no invite has this hash
--   'closed'   already accepted, declined or cancelled
--   'expired'  past its expiry
--   'self'     the parent opened their own link
--   'role'     the accepting account is not a student, or the inviter is no longer a parent
--   'full'     the student already has the most parents allowed
CREATE OR REPLACE FUNCTION public.accept_student_invite(
  p_token_hash       text,
  p_student_user_id  uuid,
  p_max_parents      integer
)
RETURNS TABLE (outcome text, linked_parent_id uuid)
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  inv      public.student_invites%ROWTYPE;
  s_role   text;
  p_role   text;
  linked   integer;
BEGIN
  SELECT * INTO inv FROM public.student_invites
   WHERE token_hash = p_token_hash
   FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'missing'::text, NULL::uuid; RETURN;
  END IF;
  IF inv.accepted_at IS NOT NULL OR inv.declined_at IS NOT NULL OR inv.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT 'closed'::text, NULL::uuid; RETURN;
  END IF;
  IF inv.expires_at <= now() THEN
    RETURN QUERY SELECT 'expired'::text, NULL::uuid; RETURN;
  END IF;
  IF inv.parent_user_id = p_student_user_id THEN
    RETURN QUERY SELECT 'self'::text, NULL::uuid; RETURN;
  END IF;
  SELECT role INTO s_role FROM public.users WHERE id = p_student_user_id;
  SELECT role INTO p_role FROM public.users WHERE id = inv.parent_user_id;
  IF s_role IS DISTINCT FROM 'student' OR p_role IS DISTINCT FROM 'parent' THEN
    RETURN QUERY SELECT 'role'::text, NULL::uuid; RETURN;
  END IF;
  -- lock the student's links so two invites accepted at once cannot both pass the count
  PERFORM 1 FROM public.users WHERE id = p_student_user_id FOR UPDATE;
  SELECT count(*) INTO linked FROM public.parent_student_links l
   WHERE l.student_user_id = p_student_user_id AND l.parent_user_id <> inv.parent_user_id;
  IF linked >= p_max_parents THEN
    RETURN QUERY SELECT 'full'::text, NULL::uuid; RETURN;
  END IF;

  UPDATE public.student_invites
     SET accepted_at = now(), accepted_by_user_id = p_student_user_id
   WHERE id = inv.id;
  INSERT INTO public.parent_student_links (parent_user_id, student_user_id)
  VALUES (inv.parent_user_id, p_student_user_id)
  ON CONFLICT DO NOTHING;
  RETURN QUERY SELECT 'linked'::text, inv.parent_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_student_invite(text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_student_invite(text, uuid, integer) TO service_role;
