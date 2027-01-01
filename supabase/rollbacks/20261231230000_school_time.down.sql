-- Undoes 20261231230000_school_time.sql. Every school keeps its last day and its students' Pro. What is lost: that a
-- school was marked paid, and that one was closed, so a closed school's staff can open it again.
drop function if exists public.leave_school_class(uuid, uuid, uuid);
drop function if exists public.join_school_class(uuid, uuid, text);
drop function if exists public.move_school_student(uuid, uuid, uuid, uuid);
drop function if exists public.reopen_school_class(uuid, uuid);
drop function if exists public.close_school(uuid);
drop function if exists public.set_school_time(uuid, date, boolean);
alter table public.schools drop column if exists closed_at;
alter table public.schools drop column if exists paid_at;

-- close_school_class as 20261230090000_school_shared_homework.sql has it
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
