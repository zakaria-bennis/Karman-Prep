-- ============================================================
-- Two guarded school writes, held by the database (school sweep, 2026-12-09). Functions only: no
-- table, column, index, policy or data change. `create or replace`, so running it twice is harmless.
-- Each runs with an empty search_path and names every object by schema; execute is revoked from
-- public, anon and authenticated and granted only to service_role. The caller's right to act (a
-- teacher's own class, an admin's school) is checked in the server action before either is called
-- (src/app/school/actions.ts); neither trusts an argument for that.
--
-- 1. claim_school_nudges: the portal checked for a recent nudge, emailed, then recorded it, so two
--    presses at once could email a child twice, and a record that failed to save was only logged.
--    Now, per student, it takes a lock, checks the last 20 hours (the same gap as before, across
--    every school, as before) and records the nudge in one statement, returning only the students
--    it claimed. The portal emails those and deletes the claim of any email that did not go out.
--    The lock is keyed by school and student, so two schools never wait on each other.
--
-- 2. close_school_class_if_empty: "Close this class" counted the class's students, then closed it,
--    so a student joining in between left a closed class with a student in it, and a failed count
--    read as none. Now it locks the class row, counts and closes in one statement. A seat being
--    added waits on that lock (its foreign key takes a share lock on the class row) and the count
--    sees any seat already committed. Returns 'closed', 'has_students' or 'not_found'.
-- ============================================================

CREATE OR REPLACE FUNCTION public.claim_school_nudges(
  p_school_id     uuid,
  p_class_id      uuid,
  p_assignment_id uuid,
  p_sender_id     uuid,
  p_student_ids   uuid[]
)
RETURNS TABLE (student_user_id uuid, nudge_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_student uuid;
  v_id      uuid;
BEGIN
  FOREACH v_student IN ARRAY coalesce(p_student_ids, '{}'::uuid[]) LOOP
    -- held to the end of the transaction: a second claim for this school and student waits, then
    -- sees the first one's row
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('school_nudge:' || p_school_id::text || ':' || v_student::text, 0)
    );
    IF NOT EXISTS (
      SELECT 1 FROM public.school_nudges AS n
      WHERE n.student_user_id = v_student
        AND n.created_at > pg_catalog.now() - interval '20 hours'
    ) THEN
      INSERT INTO public.school_nudges
        (school_id, class_id, assignment_id, student_user_id, sent_by_user_id)
      VALUES (p_school_id, p_class_id, p_assignment_id, v_student, p_sender_id)
      RETURNING id INTO v_id;
      student_user_id := v_student;
      nudge_id := v_id;
      RETURN NEXT;
    END IF;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_school_nudges(uuid, uuid, uuid, uuid, uuid[])
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_school_nudges(uuid, uuid, uuid, uuid, uuid[])
  TO service_role;

CREATE OR REPLACE FUNCTION public.close_school_class_if_empty(
  p_school_id uuid,
  p_class_id  uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_id uuid;
BEGIN
  SELECT c.id INTO v_id
  FROM public.school_classes AS c
  WHERE c.id = p_class_id
    AND c.school_id = p_school_id
    AND c.archived_at IS NULL
  FOR UPDATE;
  IF v_id IS NULL THEN
    RETURN 'not_found';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.school_seats AS s
    WHERE s.class_id = p_class_id AND s.removed_at IS NULL
  ) THEN
    RETURN 'has_students';
  END IF;
  UPDATE public.school_classes SET archived_at = pg_catalog.now() WHERE id = p_class_id;
  RETURN 'closed';
END;
$$;

REVOKE ALL ON FUNCTION public.close_school_class_if_empty(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.close_school_class_if_empty(uuid, uuid)
  TO service_role;
