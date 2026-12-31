-- ============================================================
-- A student a school or a tutor takes off starts Free with 50 questions counted from that moment (founder,
-- 2026-12-31: "The questions you've already answered should not count toward the 50."). Until now only a school's
-- whole time ending did that (20261230170000_school_fresh_free.sql). One function, replaced; no table changes.
--
-- As before: one fresh start a student, for good, so joining again and being taken off again gives no second one.
-- A student who leaves by themselves gets none.
--
-- To undo: supabase/rollbacks/20261231220000_removed_fresh_free.down.sql
-- ============================================================

CREATE OR REPLACE FUNCTION public.free_questions_from(p_user_id text)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_from timestamptz;
  v_grant uuid;
BEGIN
  SELECT g.fresh_free_at INTO v_from
  FROM public.plan_grants AS g
  WHERE g.user_id = p_user_id AND g.fresh_free_at IS NOT NULL;
  IF v_from IS NOT NULL THEN
    RETURN v_from;
  END IF;

  SELECT c.id, c.moment INTO v_grant, v_from
  FROM (
    -- the school's time ended while they sat in one of its classes: joining after, or having left before, gives
    -- nothing
    SELECT g.id, g.expires_at AS moment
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
    SELECT g.id, s.removed_at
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
    SELECT g.id, r.removed_at
    FROM public.plan_grants AS g
    JOIN public.tutor_affiliate_redemptions AS r ON r.id::text = g.source_ref
    JOIN public.users AS u ON u.id = r.student_user_id AND u.clerk_id = g.user_id
    WHERE g.user_id = p_user_id
      AND g.source = 'tutor-affiliate'
      AND r.removed_at <= now()
      AND r.removed_by <> 'student'
  ) AS c
  -- the last time they lost it: what they did on Pro before that never counts
  ORDER BY c.moment DESC
  LIMIT 1;
  IF v_grant IS NULL THEN
    RETURN NULL;
  END IF;

  BEGIN
    UPDATE public.plan_grants SET fresh_free_at = v_from WHERE id = v_grant;
  EXCEPTION WHEN unique_violation THEN
    -- asked for twice at once, and the other one kept it
    SELECT g.fresh_free_at INTO v_from
    FROM public.plan_grants AS g
    WHERE g.user_id = p_user_id AND g.fresh_free_at IS NOT NULL;
  END;
  RETURN v_from;
END;
$function$;

REVOKE ALL ON FUNCTION public.free_questions_from(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.free_questions_from(text) TO service_role;
