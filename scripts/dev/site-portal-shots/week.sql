-- A lived-in week for the made-up demo accounts the site's portal captures use (capture.mjs), run after
-- the overnight seeds: practice and Daily 10s for Priya Shah's three students, one set today for Maya,
-- Maya's starting score and tutor notes in step with the rest of her parent's portal, and progress on
-- Lakeview's homework. LOCAL or CI database only; every name and number is made up.
CREATE OR REPLACE FUNCTION pg_temp.seed_practice(
  p_student text, p_skill text, p_answers text, p_days_ago int
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_session uuid := gen_random_uuid();
  v_start   timestamptz := date_trunc('hour', now()) - make_interval(days => p_days_ago) - interval '3 hours';
  v_ids     uuid[];
  v_n       int := length(p_answers);
  v_right   int := length(replace(p_answers, 'F', ''));
BEGIN
  SELECT array_agg(id) INTO v_ids FROM (
    SELECT id FROM public.quiz_questions ORDER BY md5(id::text || p_skill || p_student) LIMIT v_n
  ) q;
  IF v_ids IS NULL OR array_length(v_ids, 1) < v_n THEN RETURN; END IF;
  INSERT INTO public.catalog_practice_sessions
    (id, student_id, skill_id, snapshots, score, started_at, completed_at)
  VALUES (
    v_session, p_student, p_skill,
    (SELECT jsonb_agg(jsonb_build_object('seed', true)) FROM generate_series(1, v_n)),
    round(100.0 * v_right / v_n), v_start, v_start + make_interval(mins => v_n * 2)
  );
  FOR i IN 1..v_n LOOP
    INSERT INTO public.catalog_practice_responses
      (session_id, ordinal, question_id, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES (
      v_session, i - 1, v_ids[i], 'A', substr(p_answers, i, 1) = 'T', 75 + (i * 7) % 50,
      v_start + make_interval(secs => i * 110)
    );
  END LOOP;
END $$;

DELETE FROM public.catalog_practice_sessions
WHERE snapshots -> 0 ->> 'seed' = 'true'
  AND student_id IN ('dev_seed_affiliate_student_1', 'dev_seed_affiliate_student_2',
    'dev_seed_affiliate_student_3');

-- Ethan Brooks: steady, a few misses on boundaries.
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_1', 'ma-skill-linear-equations-in-one-variable', 'TTTTFTTTTT', 0);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_1', 'rw-skill-sentence-boundaries-and-joining-independent-clauses', 'FTFTTFTFFT', 1);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_1', 'rw-skill-words-in-context', 'TTTTTTFTTT', 2);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_1', 'ma-skill-percentages', 'TTFTTTTTFT', 4);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_1', 'rw-skill-transitions', 'TFTTFTFTTF', 6);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_1', 'ma-skill-linear-functions', 'TTTFTTTTTT', 8);
-- Chloe Nguyen: strong in reading, working on functions.
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_2', 'rw-skill-central-ideas-and-details', 'TTTTTTTTFT', 0);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_2', 'ma-skill-nonlinear-functions', 'TFFTFTTFTF', 1);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_2', 'rw-skill-command-of-evidence', 'TTTTFTTTTT', 3);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_2', 'ma-skill-linear-functions', 'TTFTTFTTTF', 5);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_2', 'rw-skill-words-in-context', 'TTTTTTTTTT', 7);
-- Marcus Lee: newer, practicing most days.
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_3', 'ma-skill-linear-equations-in-one-variable', 'TFTFTTFTFT', 0);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_3', 'rw-skill-transitions', 'FTTFTFTTFT', 2);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_3', 'ma-skill-ratios-rates-proportional-relationships-and-units', 'TTFTFTTTFT', 3);
SELECT pg_temp.seed_practice('dev_seed_affiliate_student_3', 'rw-skill-subject-verb-agreement', 'TFTTTFTTFT', 5);
-- Maya Johnson (the parent demo's child): one set today, so her parent's Day page has today's practice.
DELETE FROM public.catalog_practice_sessions
WHERE snapshots -> 0 ->> 'seed' = 'true' AND student_id = 'dev_seed_student_private'
  AND started_at > now() - interval '20 hours';
SELECT pg_temp.seed_practice('dev_seed_student_private', 'rw-skill-inferences', 'TTFTTTTFTT', 0);
-- Daily 10s for the same three students: the tutor's roster counts quiz runs for "This week" and
-- "Last on", so a few days of them make the roster read like a real week.
CREATE OR REPLACE FUNCTION pg_temp.seed_daily(p_student text, p_answers text, p_days_ago int)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  v_run   uuid := gen_random_uuid();
  v_start timestamptz := date_trunc('hour', now()) - make_interval(days => p_days_ago) - interval '5 hours';
  v_ids   uuid[];
  v_n     int := length(p_answers);
BEGIN
  SELECT array_agg(id) INTO v_ids FROM (
    SELECT id FROM public.quiz_questions ORDER BY md5(id::text || p_student || p_days_ago) LIMIT v_n
  ) q;
  IF v_ids IS NULL OR array_length(v_ids, 1) < v_n THEN RETURN; END IF;
  INSERT INTO public.quiz_runs (id, student_id, kind, run_key, scope, form, snapshots, started_at, completed_at)
  VALUES (
    v_run, p_student, 'daily-ten', 'site-capture:' || v_run, null, '{}'::jsonb,
    (SELECT jsonb_agg(jsonb_build_object('seed', true)) FROM generate_series(1, v_n)),
    v_start, v_start + make_interval(mins => v_n * 2)
  );
  FOR i IN 1..v_n LOOP
    INSERT INTO public.quiz_run_responses
      (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct,
       response_time_seconds, answered_at)
    VALUES (
      v_run, i - 1, 'daily', v_ids[i], 'ma-skill-linear-equations-in-one-variable', 3, 'A',
      substr(p_answers, i, 1) = 'T', 70 + (i * 11) % 60, v_start + make_interval(secs => i * 100)
    );
  END LOOP;
END $$;

DELETE FROM public.quiz_runs
WHERE run_key LIKE 'site-capture:%'
  AND student_id IN ('dev_seed_affiliate_student_1', 'dev_seed_affiliate_student_2',
    'dev_seed_affiliate_student_3');

SELECT pg_temp.seed_daily('dev_seed_affiliate_student_1', 'TTFTTTTFTT', 0);
SELECT pg_temp.seed_daily('dev_seed_affiliate_student_1', 'TTTTFTTTTT', 2);
SELECT pg_temp.seed_daily('dev_seed_affiliate_student_1', 'TFTTTTFTTT', 3);
SELECT pg_temp.seed_daily('dev_seed_affiliate_student_2', 'TTTTTTTFTT', 1);
SELECT pg_temp.seed_daily('dev_seed_affiliate_student_2', 'TTTFTTTTTT', 4);
SELECT pg_temp.seed_daily('dev_seed_affiliate_student_3', 'TFTFTTFTTF', 0);
SELECT pg_temp.seed_daily('dev_seed_affiliate_student_3', 'FTTFTTTFTT', 1);
SELECT pg_temp.seed_daily('dev_seed_affiliate_student_3', 'TTFTFTTFTT', 5);

-- Maya's starting score: her parent's home page reads it from guarantee_starts, and without one it
-- says she has not taken the placement exam, beside a first exam of 1200. An admin-set start of 1200,
-- dated with that first exam, keeps the two in step.
DELETE FROM public.guarantee_starts WHERE student_clerk_id = 'dev_seed_student_private';
INSERT INTO public.guarantee_starts (student_clerk_id, score, source, source_id, set_at)
SELECT 'dev_seed_student_private', 1200, 'admin', null,
  coalesce((SELECT min(completed_at) FROM public.exam_sittings
            WHERE student_id = 'dev_seed_student_private' AND completed_at IS NOT NULL),
           now() - interval '7 weeks');

-- Lakeview's homework: the seeds assign Linear equations practice at the moment they run, after the
-- week's practice, so nobody reads as done. The assignment moves back three days, and Hannah
-- (dev_seed_school_student_3) does a set on it today, so the Homework page shows real progress.
UPDATE public.school_assignments SET created_at = now() - interval '3 days'
WHERE kind = 'skill_practice' AND target_id = 'ma-skill-linear-equations-in-one-variable'
  AND class_id = '5c400000-0000-4000-8000-000000000003';
DELETE FROM public.catalog_practice_sessions
WHERE snapshots -> 0 ->> 'seed' = 'true' AND student_id = 'dev_seed_school_student_3';
SELECT pg_temp.seed_practice('dev_seed_school_student_3', 'ma-skill-linear-equations-in-one-variable', 'TTFTTTFTTT', 0);

-- Maya's tutor is David (dev_seed_tutor_david) everywhere else in her parent's portal, but the
-- seeded notes come from the generic test tutor, signed "Dev". They move to David.
UPDATE public.parent_session_notes
SET tutor_user_id = (SELECT id FROM public.users WHERE clerk_id = 'dev_seed_tutor_david')
WHERE student_user_id = (SELECT id FROM public.users WHERE clerk_id = 'dev_seed_student_private')
  AND tutor_user_id = (SELECT id FROM public.users WHERE clerk_id = 'dev_seed_tutor')
  AND EXISTS (SELECT 1 FROM public.users WHERE clerk_id = 'dev_seed_tutor_david');

-- The site offers tutors 40 students at once (offer.ts, TUTOR_AFFILIATE_PLAN.maxStudents); the table's
-- default is 50. The demo tutor's limit follows the offer, so the picture matches the page around it.
UPDATE public.tutor_affiliates SET seat_limit = 40
WHERE tutor_user_id = (SELECT id FROM public.users WHERE clerk_id = 'dev_seed_affiliate_tutor');

-- Maya takes her weekly test. Without one for every week since her first session, her parent's home page
-- says "Off track" and counts the missed weeks, which is a story about a family that stopped, not this one.
-- One finished sitting a week, with no result of its own: her score line already comes from her history.
-- (a database with no exams built gets empty ones to point at)
INSERT INTO public.exam_forms (form, level, seed)
SELECT f, 'standard', 'site-capture' FROM generate_series(2, 13) AS f ON CONFLICT (form) DO NOTHING;
DELETE FROM public.exam_sittings
WHERE student_id = 'dev_seed_student_private' AND plan ->> 'seed' = 'site-capture';
INSERT INTO public.exam_sittings (student_id, form, time_zone, opened_by, started_at, plan, completed_at)
SELECT 'dev_seed_student_private', 2 + w, 'America/Chicago', 'window',
  now() - make_interval(days => 1 + 7 * w, hours => 3), '{"seed": "site-capture"}'::jsonb,
  now() - make_interval(days => 1 + 7 * w)
FROM generate_series(0, 11) AS w;
