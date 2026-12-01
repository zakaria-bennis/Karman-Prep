-- ============================================================
-- Local seed for the rebuilt school portal (overnight, 2026-11-30). LOCAL DATABASE ONLY.
-- Runs after parent-school.sql (name order). Safe to run again: it clears its own rows first.
--
-- * Elena Park (dev_seed_school_teacher_2, fake) teaches Period 5 at Lakeview.
-- * An open invite to new.teacher@karman.local.
-- * This week's practice for Period 3: Isabella steady, Jamal stuck on Linear functions, Hannah a
--   little, Diego nothing (quiet).
-- * A full-length test assigned to Period 3 two days ago: Isabella finished (1180), Hannah started.
-- Seeded rows carry {"seed": "school-portal"} in their snapshots or plan.
-- ============================================================

INSERT INTO public.users (clerk_id, role, email, first_name, last_name)
VALUES ('dev_seed_school_teacher_2', 'tutor', 'elena.park@karman.local', 'Elena', 'Park')
ON CONFLICT (clerk_id) DO NOTHING;

DO $$
DECLARE
  v_school uuid := '5c400000-0000-4000-8000-000000000001';
  v_class3 uuid := '5c400000-0000-4000-8000-000000000003';
  v_class5 uuid := '5c400000-0000-4000-8000-000000000005';
  v_elena  uuid;
  v_teacher uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.schools WHERE id = v_school) THEN
    RAISE NOTICE 'school-portal seed: Lakeview is missing, skipped';
    RETURN;
  END IF;
  SELECT id INTO v_elena FROM public.users WHERE clerk_id = 'dev_seed_school_teacher_2';
  SELECT id INTO v_teacher FROM public.users WHERE clerk_id = 'dev_seed_teacher';
  INSERT INTO public.school_members (school_id, user_id, role)
  VALUES (v_school, v_elena, 'teacher') ON CONFLICT DO NOTHING;
  UPDATE public.school_classes SET teacher_user_id = v_elena WHERE id = v_class5;

  DELETE FROM public.school_invites WHERE school_id = v_school AND email = 'new.teacher@karman.local';
  INSERT INTO public.school_invites (school_id, email, role, invited_by_user_id)
  VALUES (v_school, 'new.teacher@karman.local', 'teacher', v_teacher);

  DELETE FROM public.school_assignments
  WHERE class_id = v_class3 AND kind = 'full_length_test';
  INSERT INTO public.school_assignments
    (school_id, class_id, assigned_by_user_id, kind, target_id, title, due_on, created_at)
  VALUES (v_school, v_class3, v_teacher, 'full_length_test', NULL, 'Full-length practice test',
    current_date + 5, now() - interval '2 days');
END $$;

CREATE OR REPLACE FUNCTION pg_temp.seed_week(
  p_student text, p_skill text, p_answers text, p_days_ago int
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_session uuid := gen_random_uuid();
  v_start   timestamptz := now() - make_interval(days => p_days_ago) - interval '2 hours';
  v_ids     uuid[];
  v_n       int := length(p_answers);
  v_right   int := length(replace(p_answers, 'F', ''));
BEGIN
  SELECT array_agg(id) INTO v_ids FROM (
    SELECT id FROM public.quiz_questions ORDER BY md5(id::text || p_skill || p_student || p_days_ago) LIMIT v_n
  ) q;
  IF v_ids IS NULL OR array_length(v_ids, 1) < v_n THEN RETURN; END IF;
  INSERT INTO public.catalog_practice_sessions
    (id, student_id, skill_id, snapshots, score, started_at, completed_at)
  VALUES (
    v_session, p_student, p_skill,
    (SELECT jsonb_agg(jsonb_build_object('seed', 'school-portal')) FROM generate_series(1, v_n)),
    round(100.0 * v_right / v_n), v_start, v_start + make_interval(mins => v_n * 2)
  );
  FOR i IN 1..v_n LOOP
    INSERT INTO public.catalog_practice_responses
      (session_id, ordinal, question_id, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES (v_session, i - 1, v_ids[i], 'A', substr(p_answers, i, 1) = 'T', 70 + (i * 7) % 50,
      v_start + make_interval(secs => i * 100));
  END LOOP;
END $$;

DELETE FROM public.catalog_practice_sessions WHERE snapshots -> 0 ->> 'seed' = 'school-portal';
DELETE FROM public.exam_sittings WHERE plan ->> 'seed' = 'school-portal';

-- Isabella: steady, most days
SELECT pg_temp.seed_week('dev_seed_school_student_1', 'ma-skill-linear-equations-in-one-variable', 'TTTTFTTT', 0);
SELECT pg_temp.seed_week('dev_seed_school_student_1', 'rw-skill-words-in-context', 'TTTFTTTT', 2);
SELECT pg_temp.seed_week('dev_seed_school_student_1', 'ma-skill-percentages', 'TTFTTTTT', 4);
-- Jamal: keeps missing Linear functions
SELECT pg_temp.seed_week('dev_seed_school_student_2', 'ma-skill-linear-functions', 'FTFFTFFF', 1);
SELECT pg_temp.seed_week('dev_seed_school_student_2', 'ma-skill-linear-functions', 'FFTFFTFF', 3);
-- Hannah: a little
SELECT pg_temp.seed_week('dev_seed_school_student_3', 'rw-skill-transitions', 'TTFTTFTT', 2);

-- the finished sitting borrows a real result's full shape (the student portal reads every part of it)
-- with its own total; skipped when no real result exists to borrow
INSERT INTO public.exam_sittings (student_id, form, time_zone, opened_by, started_at, plan, completed_at, result)
SELECT 'dev_seed_school_student_1', 1, 'America/Chicago', 'window', now() - interval '1 day 3 hours',
  '{"seed": "school-portal"}', now() - interval '1 day',
  r.result || '{"total": 1180, "seed": "school-portal"}'::jsonb
FROM (SELECT result FROM public.exam_sittings
      WHERE result ? 'math' AND coalesce(plan ->> 'seed', '') <> 'school-portal' LIMIT 1) r;
INSERT INTO public.exam_sittings (student_id, form, time_zone, opened_by, started_at, plan)
VALUES ('dev_seed_school_student_3', 1, 'America/Chicago', 'window', now() - interval '40 minutes',
  '{"seed": "school-portal"}');
