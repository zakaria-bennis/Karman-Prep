-- ============================================================
-- School homework a class does together, and closing a class that still has students (2026-12-30).
-- Safe to run before the code that uses it: the column may be empty and the function is new, so the
-- site as it was goes on working.
--
-- 1. school_assignments.question_ids: the questions of work the whole class shares, in the order they
--    are asked. Everyone gets the same ones with the same letters, so a teacher can go over them.
--    Empty (null) means each student gets their own ("Personalized"), as every row before this one did.
--
-- 2. close_school_class: closes a class with its students in one step. It locks the class row, ends
--    every active seat in it, ends the school's plan for the students who sit in no other class of the
--    school, and closes the class. Returns how many students left, or null when there is no such open
--    class. The caller's right to close the class is checked in the server code first
--    (src/app/school/actions.ts); execute is granted to service_role alone. close_school_class_if_empty
--    stays: the site as it was calls it until the new code is live.
--
-- To undo: drop function public.close_school_class(uuid, uuid, uuid);
--          alter table public.school_assignments drop column question_ids;
-- ============================================================

ALTER TABLE public.school_assignments
  ADD COLUMN IF NOT EXISTS question_ids uuid[];

ALTER TABLE public.school_assignments
  DROP CONSTRAINT IF EXISTS school_assignments_question_ids_size;
ALTER TABLE public.school_assignments
  ADD CONSTRAINT school_assignments_question_ids_size
  CHECK (question_ids IS NULL OR cardinality(question_ids) BETWEEN 1 AND 40);

COMMENT ON COLUMN public.school_assignments.question_ids IS
  'The questions the whole class shares, in order; null when each student gets their own.';

CREATE OR REPLACE FUNCTION public.close_school_class(
  p_school_id uuid,
  p_class_id  uuid,
  p_actor_id  uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id   uuid;
  v_left uuid[];
BEGIN
  -- a join (for share) and this close wait on each other
  SELECT c.id INTO v_id
  FROM public.school_classes AS c
  WHERE c.id = p_class_id
    AND c.school_id = p_school_id
    AND c.archived_at IS NULL
  FOR UPDATE;
  IF v_id IS NULL THEN
    RETURN NULL;
  END IF;

  WITH gone AS (
    UPDATE public.school_seats AS s
    SET removed_at = pg_catalog.now(), removed_by_user_id = p_actor_id
    WHERE s.class_id = p_class_id AND s.removed_at IS NULL
    RETURNING s.student_user_id
  )
  SELECT coalesce(pg_catalog.array_agg(DISTINCT g.student_user_id), '{}'::uuid[])
  INTO v_left FROM gone AS g;

  UPDATE public.plan_grants AS p
  SET revoked_at = pg_catalog.now()
  FROM public.users AS u
  WHERE u.id = ANY (v_left)
    AND p.user_id = u.clerk_id
    AND p.source = 'school'
    AND p.source_ref = p_school_id::text
    AND p.revoked_at IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.school_seats AS s
      WHERE s.school_id = p_school_id
        AND s.student_user_id = u.id
        AND s.removed_at IS NULL
    );

  UPDATE public.school_classes SET archived_at = pg_catalog.now() WHERE id = p_class_id;
  RETURN pg_catalog.cardinality(v_left);
END;
$$;

REVOKE ALL ON FUNCTION public.close_school_class(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_school_class(uuid, uuid, uuid)
  TO service_role;
