-- Joining a tutor's group with their code, in one step.
--
-- The app ended the old tutor's link and Pro first, then made the new link, then gave its Pro: when a later
-- step failed, the student was left with neither tutor. tutor_affiliate_join does all of it or none of it.
-- And a code the tutor replaced while a student was joining no longer lets them in: the check that counts the
-- seats now looks at the code too.
--
-- The site that is live now goes on as before: it adds links itself, and only a replaced code is refused.
--
-- Undo: drop function public.tutor_affiliate_join(uuid, uuid, uuid); then create
-- tutor_affiliate_enforce_seat_limit again as in 20261108043000_tutor_affiliate.sql.

CREATE OR REPLACE FUNCTION public.tutor_affiliate_enforce_seat_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_limit smallint;
  v_live  integer;
BEGIN
  IF NEW.removed_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Waits for a code that is being replaced. Before the tutor's row is locked, or the two would wait for
  -- each other.
  PERFORM 1
    FROM public.tutor_affiliate_codes
   WHERE id = NEW.code_id
     AND affiliate_id = NEW.affiliate_id
     AND retired_at IS NULL
     FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'tutor_affiliate_code_retired';
  END IF;

  SELECT seat_limit INTO v_limit
    FROM public.tutor_affiliates
   WHERE id = NEW.affiliate_id
     FOR UPDATE;
  IF v_limit IS NULL THEN
    RAISE EXCEPTION 'tutor_affiliate_not_found';
  END IF;

  SELECT count(*) INTO v_live
    FROM public.tutor_affiliate_redemptions
   WHERE affiliate_id = NEW.affiliate_id
     AND removed_at IS NULL;
  IF v_live >= v_limit THEN
    RAISE EXCEPTION 'tutor_affiliate_seat_limit_reached';
  END IF;

  RETURN NEW;
END;
$$;

-- p_leaves: the link to another tutor that the student gives up for this one, or null.
CREATE OR REPLACE FUNCTION public.tutor_affiliate_join(
  p_student_user_id uuid,
  p_code_id uuid,
  p_leaves uuid
)
RETURNS SETOF public.tutor_affiliate_redemptions
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_link public.tutor_affiliate_redemptions;
BEGIN
  UPDATE public.tutor_affiliate_redemptions
     SET removed_at = now(), removed_by = 'student'
   WHERE id = p_leaves
     AND student_user_id = p_student_user_id
     AND removed_at IS NULL;
  IF FOUND THEN
    UPDATE public.plan_grants
       SET revoked_at = now()
     WHERE source = 'tutor-affiliate'
       AND source_ref = p_leaves::text
       AND revoked_at IS NULL;
  END IF;

  INSERT INTO public.tutor_affiliate_redemptions (affiliate_id, code_id, student_user_id)
  SELECT c.affiliate_id, c.id, p_student_user_id
    FROM public.tutor_affiliate_codes AS c
   WHERE c.id = p_code_id
  RETURNING * INTO v_link;
  IF v_link.id IS NULL THEN
    RAISE EXCEPTION 'tutor_affiliate_code_retired';
  END IF;

  INSERT INTO public.plan_grants (user_id, plan_id, source, source_ref, sponsor_user_id)
  SELECT s.clerk_id, 'practice', 'tutor-affiliate', v_link.id::text, t.clerk_id
    FROM public.tutor_affiliates AS a
    JOIN public.users AS t ON t.id = a.tutor_user_id
    JOIN public.users AS s ON s.id = p_student_user_id
   WHERE a.id = v_link.affiliate_id;

  RETURN NEXT v_link;
END;
$$;

REVOKE ALL ON FUNCTION public.tutor_affiliate_join(uuid, uuid, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.tutor_affiliate_join(uuid, uuid, uuid) TO service_role;
