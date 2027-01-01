-- ============================================================
-- New questions on Free each time a school's time ends (founder, 2026-12-31: "new questions each time, like a
-- school's time ends with us"). Until now a student had one fresh start for good (20261231220000_removed_fresh_free.sql).
--
-- Each end of a school's time that a student sat through starts Free over from that moment. Being taken off by a
-- school or a tutor still starts it over once, and only for one who never had a start: leaving, joining again and
-- being taken off bring nothing more.
--
-- `free_start` also says which of the two it was: how many questions come after a school's end is the app's own number
-- (SCHOOL_PLAN.newQuestions, src/lib/marketing/offer.ts). `free_questions_from` stays for the code that was live
-- before this one; it answers with the same moment.
--
-- To undo: supabase/rollbacks/20261231233000_school_new_questions.down.sql
-- ============================================================

ALTER TABLE public.plan_grants ADD COLUMN IF NOT EXISTS fresh_free_ended boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.plan_grants.fresh_free_ended IS
  'fresh_free_at is the end of a school''s time, not the day the student was taken off.';
UPDATE public.plan_grants SET fresh_free_ended = true
WHERE source = 'school' AND fresh_free_at IS NOT NULL AND fresh_free_at = expires_at;

CREATE OR REPLACE FUNCTION public.free_start(p_user_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_had timestamptz;
  v_had_ended boolean;
  v_from timestamptz;
  v_ended boolean;
  v_grant uuid;
BEGIN
  SELECT g.fresh_free_at, g.fresh_free_ended INTO v_had, v_had_ended
  FROM public.plan_grants AS g
  WHERE g.user_id = p_user_id AND g.fresh_free_at IS NOT NULL;

  SELECT c.id, c.moment, c.ended INTO v_grant, v_from, v_ended
  FROM (
    -- the school's time ended while they sat in one of its classes: joining after, or having left before, gives
    -- nothing
    SELECT g.id, g.expires_at AS moment, true AS ended
    FROM public.plan_grants AS g
    WHERE g.user_id = p_user_id
      AND g.source = 'school'
      AND g.expires_at <= now()
      -- a school that renews is between two payments, not over
      AND EXISTS (
        SELECT 1 FROM public.schools AS sc
        WHERE sc.id::text = g.source_ref AND sc.billing_status IN ('free_year', 'canceled')
      )
      AND EXISTS (
        SELECT 1
        FROM public.school_seats AS s
        JOIN public.users AS u ON u.id = s.student_user_id
        WHERE u.clerk_id = p_user_id
          AND s.school_id::text = g.source_ref
          AND s.joined_at < g.expires_at
          AND (s.removed_at IS NULL OR s.removed_at >= g.expires_at)
      )
    UNION ALL
    -- the school took them out of its last class for them while it still gave them Pro
    SELECT g.id, s.removed_at, false
    FROM public.plan_grants AS g
    JOIN public.users AS u ON u.clerk_id = g.user_id
    JOIN public.school_seats AS s ON s.student_user_id = u.id AND s.school_id::text = g.source_ref
    WHERE g.user_id = p_user_id
      AND g.source = 'school'
      AND s.removed_at <= now()
      AND (g.expires_at IS NULL OR s.removed_at < g.expires_at)
      -- one who left by themselves, or took another class's code, is the one who removed it
      AND s.removed_by_user_id IS DISTINCT FROM s.student_user_id
      AND NOT EXISTS (
        SELECT 1 FROM public.school_seats AS o
        WHERE o.student_user_id = s.student_user_id AND o.school_id = s.school_id
          AND (o.removed_at IS NULL OR o.removed_at > s.removed_at)
      )
    UNION ALL
    -- their tutor, or the founder, took them off the tutor's list
    SELECT g.id, r.removed_at, false
    FROM public.plan_grants AS g
    JOIN public.tutor_affiliate_redemptions AS r ON r.id::text = g.source_ref
    JOIN public.users AS u ON u.id = r.student_user_id AND u.clerk_id = g.user_id
    WHERE g.user_id = p_user_id
      AND g.source = 'tutor-affiliate'
      AND r.removed_at <= now()
      AND r.removed_by <> 'student'
  ) AS c
  -- after the first start, only a later end of a school's time gives another
  WHERE v_had IS NULL OR (c.ended AND c.moment > v_had)
  -- the last time they lost it: what they did on Pro before that never counts
  ORDER BY c.moment DESC
  LIMIT 1;
  IF v_grant IS NULL THEN
    RETURN CASE WHEN v_had IS NOT NULL
      THEN pg_catalog.jsonb_build_object('from', v_had, 'ended', v_had_ended) END;
  END IF;

  BEGIN
    -- one row a student holds it (plan_grants_one_fresh_free)
    UPDATE public.plan_grants SET fresh_free_at = NULL, fresh_free_ended = false
    WHERE user_id = p_user_id AND fresh_free_at IS NOT NULL AND id <> v_grant;
    UPDATE public.plan_grants SET fresh_free_at = v_from, fresh_free_ended = v_ended WHERE id = v_grant;
  EXCEPTION WHEN unique_violation THEN
    -- asked for twice at once, and the other one kept it
    SELECT g.fresh_free_at, g.fresh_free_ended INTO v_from, v_ended
    FROM public.plan_grants AS g
    WHERE g.user_id = p_user_id AND g.fresh_free_at IS NOT NULL;
  END;
  RETURN pg_catalog.jsonb_build_object('from', v_from, 'ended', v_ended);
END;
$function$;

REVOKE ALL ON FUNCTION public.free_start(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.free_start(text) TO service_role;

CREATE OR REPLACE FUNCTION public.free_questions_from(p_user_id text)
RETURNS timestamptz
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT (public.free_start(p_user_id) ->> 'from')::timestamptz;
$function$;

REVOKE ALL ON FUNCTION public.free_questions_from(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.free_questions_from(text) TO service_role;
