-- ============================================================
-- One nudge per student per 20 hours, held by the database (school sweep, 2026-12-09).
--
-- The school portal checked for a recent nudge, sent the email, then recorded it: two presses at once
-- (two tabs, a double tap) could both pass the check and email a child twice, and a record that failed
-- to save was only logged. claim_school_nudges takes a per-student lock, checks the last 20 hours and
-- records the nudge in one statement, returning only the students it claimed. The portal emails those
-- and deletes the claim of any email that did not go out, so that student can be nudged again.
--
-- Additive: one function, no table change. Callable by the service role only. Safe to run twice.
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
SET search_path = public
AS $$
DECLARE
  v_student uuid;
  v_id      uuid;
BEGIN
  FOREACH v_student IN ARRAY coalesce(p_student_ids, '{}') LOOP
    -- held to the end of this statement's transaction: a second claim for the same student waits,
    -- then sees the first one's row
    PERFORM pg_advisory_xact_lock(hashtextextended('school_nudge:' || v_student::text, 0));
    IF NOT EXISTS (
      SELECT 1 FROM public.school_nudges n
      WHERE n.student_user_id = v_student
        AND n.created_at > now() - interval '20 hours'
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
