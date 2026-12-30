-- ============================================================
-- A school's time ends: its students start Free with 50 questions counted from then, not from everything
-- they ever answered (founder, 2026-12-30: "Fresh 50 and a warning"). Only adds: one column that is empty on
-- every row there is, one index and one function. The site as it was reads none of them.
--
-- plan_grants.fresh_free_at   on the school seat's grant that gave a student their fresh start: the moment
--                             that school's time ended. One a student, for good (the unique index), so
--                             leaving a class and joining again, or another school's time ending, gives no
--                             second one.
-- free_questions_from(user)   that moment, or null. It keeps the start the first time it is asked for, which
--                             is the first time the student's Free questions are counted. Service role only.
--
-- To undo: supabase/rollbacks/20261230120000_school_fresh_free.down.sql
-- ============================================================

ALTER TABLE public.plan_grants ADD COLUMN IF NOT EXISTS fresh_free_at timestamptz;

COMMENT ON COLUMN public.plan_grants.fresh_free_at IS
  'When this student''s school time ended and Free''s questions began to count anew; one row a student.';

CREATE UNIQUE INDEX IF NOT EXISTS plan_grants_one_fresh_free
  ON public.plan_grants (user_id) WHERE fresh_free_at IS NOT NULL;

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
