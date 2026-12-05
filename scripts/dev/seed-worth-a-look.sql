-- Made-up answers that raise every "Worth a look" signal for the test student Sofia
-- (dev_seed_student_cohort), with her classmate Ben. LOCAL DOCKER DATABASE ONLY:
--   docker exec -i supabase_db_karman-local psql -U postgres < scripts/dev/seed-worth-a-look.sql
-- Never run it against production. Safe to run twice: it deletes its own runs first.
DO $$
DECLARE
  sofia text := 'dev_seed_student_cohort';
  ben text := 'dev_seed_cohort_mate_1';
  hard uuid[];
  typed uuid[];
  r_old uuid := '5eed0000-0000-4000-8000-000000000001';
  r_set uuid := '5eed0000-0000-4000-8000-000000000002';
  r_trial uuid := '5eed0000-0000-4000-8000-000000000003';
  r_shared uuid := '5eed0000-0000-4000-8000-000000000004';
  r_ben uuid := '5eed0000-0000-4000-8000-000000000005';
  laptop jsonb := '{"width":1440,"height":800,"touch":false,"utcOffset":360}';
  phone jsonb := '{"width":390,"height":760,"touch":true,"utcOffset":360}';
  t timestamptz;
  i int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE clerk_id = sofia) THEN
    RAISE EXCEPTION 'No dev_seed_student_cohort here: this is not the local test database';
  END IF;
  DELETE FROM public.quiz_runs WHERE id IN (r_old, r_set, r_trial, r_shared, r_ben);

  SELECT array_agg(id) INTO hard FROM (
    SELECT id FROM public.quiz_questions
    WHERE is_live AND difficulty_level >= 5 AND answer_format = 'multiple_choice'
      AND length(question_text) + length(coalesce(passage, '')) > 600
    ORDER BY id LIMIT 40) q;
  SELECT array_agg(id) INTO typed FROM (
    SELECT id FROM public.quiz_questions
    WHERE is_live AND difficulty_level >= 5 AND answer_format = 'numeric_entry'
    ORDER BY id LIMIT 4) q;

  INSERT INTO public.quiz_runs (id, student_id, kind, run_key, form, snapshots, started_at, completed_at)
  VALUES
    (r_old, sofia, 'practice-set', 'seed-worth-old', '{}', '[{}]', now() - interval '20 days', now() - interval '20 days' + interval '30 minutes'),
    (r_set, sofia, 'practice-set', 'seed-worth-set', '{}', '[{}]', now() - interval '2 days', now() - interval '2 days' + interval '12 minutes'),
    (r_trial, sofia, 'time-trial', 'seed-worth-trial', '{}', '[{}]', now() - interval '1 day', now() - interval '1 day' + interval '10 minutes'),
    (r_shared, sofia, 'domain-quiz', 'seed-worth-shared', '{}', '[{}]', now() - interval '3 days', now() - interval '3 days' + interval '20 minutes'),
    (r_ben, ben, 'domain-quiz', 'seed-worth-shared', '{}', '[{}]', now() - interval '3 days', now() - interval '3 days' + interval '25 minutes');

  -- 20 days ago: 14 hard questions, 4 right
  FOR i IN 0..13 LOOP
    INSERT INTO public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES (r_old, i, 'seed', hard[i + 1], 'rw-main-idea', 6, 'A', i < 4, 70, now() - interval '20 days' + i * interval '2 minutes');
  END LOOP;

  -- 2 days ago: 8 hard questions, 7 right, four of them in a few seconds, three copied or captured
  FOR i IN 0..7 LOOP
    t := now() - interval '2 days' + i * interval '80 seconds';
    INSERT INTO public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES (r_set, i, 'seed', hard[i + 15], 'rw-main-idea', 6, 'B', i <> 7, CASE WHEN i < 4 THEN 3 ELSE 75 END, t);
    INSERT INTO public.quiz_response_signals (run_id, question_id, student_id, position, active_ms, away_ms, idle_ms, answered_ms, copies, screenshot_keys, device, updated_at)
    VALUES (r_set, hard[i + 15], sofia, i, CASE WHEN i < 4 THEN 2400 + i * 400 ELSE 75000 END, 0, 0,
            CASE WHEN i < 4 THEN 2400 + i * 400 ELSE 75000 END,
            CASE WHEN i IN (1, 2) THEN 1 ELSE 0 END, CASE WHEN i IN (2, 5) THEN 2 ELSE 0 END, laptop, t);
  END LOOP;

  -- yesterday: off the page then right twice, two typed answers pasted, and a phone in between
  FOR i IN 0..5 LOOP
    t := now() - interval '1 day' + i * interval '90 seconds';
    INSERT INTO public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES (r_trial, i, 'seed', CASE WHEN i < 2 THEN typed[i + 1] ELSE hard[i + 25] END, 'm-linear-equations', 5,
            CASE WHEN i < 2 THEN '12.5' ELSE 'D' END, true, 60, t);
    INSERT INTO public.quiz_response_signals (run_id, question_id, student_id, position, active_ms, away_ms, idle_ms, aways, answered_ms, pastes, device, updated_at)
    VALUES (r_trial, CASE WHEN i < 2 THEN typed[i + 1] ELSE hard[i + 25] END, sofia, i,
            CASE WHEN i IN (2, 3) THEN 9000 ELSE 60000 END, CASE WHEN i IN (2, 3) THEN 48000 ELSE 0 END, 0,
            CASE WHEN i IN (2, 3) THEN 1 ELSE 0 END, CASE WHEN i IN (2, 3) THEN 9000 ELSE 60000 END,
            CASE WHEN i < 2 THEN 1 ELSE 0 END, CASE WHEN i = 4 THEN phone ELSE laptop END, t);
  END LOOP;

  -- 3 days ago: Sofia and Ben miss the same seven questions, six with the same wrong answer
  FOR i IN 0..6 LOOP
    INSERT INTO public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES
      (r_shared, i, 'seed', hard[i + 32], 'rw-main-idea', 5, 'C', false, 80, now() - interval '3 days' + i * interval '2 minutes'),
      (r_ben, i, 'seed', hard[i + 32], 'rw-main-idea', 5, CASE WHEN i = 6 THEN 'A' ELSE 'C' END, false, 85, now() - interval '3 days' + i * interval '2 minutes' + interval '1 minute');
  END LOOP;
END $$;
