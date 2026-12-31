-- Undoes 20261231220000_removed_fresh_free.sql: the function as 20261230170000_school_fresh_free.sql made it. A fresh start already given stays.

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

  -- they sat in one of the school's classes when its time ended: joining after, or having left before,
  -- gives nothing
  SELECT g.id, g.expires_at INTO v_grant, v_from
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
  ORDER BY g.expires_at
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
