-- Made-up answers that meet the bar for "Possible academic dishonesty detected" (verdict.ts) for the
-- sample student dev_seed_student_mid, renamed Sofia Reyes here, so the tutor dev_seed_tutor sees
-- the card and the roster note. Every account and question is invented. LOCAL OR CI DATABASE ONLY:
--   docker exec -i supabase_db_karman-local psql -U postgres < scripts/dev/seed-dishonesty.sql
-- Never run it against production: it stops when the database holds more than 1,000 questions.
-- Safe to run twice: it deletes its own runs first.
--
-- What it makes, all in the last 30 days except the first set:
--   40 days ago  14 hard questions, 4 right (the "before" of the rise)
--   10 days ago  14 hard questions, 3 right, worked through on the page
--    2 days ago  5 hard questions right in about 2 seconds each, 3 wrong at a normal pace
--    yesterday   11 hard questions, all right, each after 35 to 60 seconds off the page; six of
--                them first answered wrong, then changed to the right choice
DO $$
DECLARE
  sofia text := 'dev_seed_student_mid';
  qs uuid[];
  r_old uuid := '5eed0000-0000-4000-8000-0000000000d1';
  r_base uuid := '5eed0000-0000-4000-8000-0000000000d2';
  r_fast uuid := '5eed0000-0000-4000-8000-0000000000d3';
  r_away uuid := '5eed0000-0000-4000-8000-0000000000d4';
  laptop jsonb := '{"width":1440,"height":900,"touch":false,"utcOffset":360}';
  skill text := 'm-solving-linear-equations';
  t timestamptz;
  i int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE clerk_id = sofia) THEN
    RAISE EXCEPTION 'No dev_seed_student_mid here: this is not the sample database';
  END IF;
  IF (SELECT count(*) FROM public.quiz_questions) > 1000 THEN
    RAISE EXCEPTION 'More than 1,000 questions: this is not the sample database';
  END IF;
  UPDATE public.users SET first_name = 'Sofia', last_name = 'Reyes' WHERE clerk_id = sofia;
  DELETE FROM public.quiz_runs WHERE id IN (r_old, r_base, r_fast, r_away);
  DELETE FROM public.integrity_dismissals WHERE student_id = sofia;
  DELETE FROM public.integrity_results WHERE student_id = sofia;

  -- questions she has never met
  SELECT array_agg(id) INTO qs FROM (
    SELECT q.id FROM public.quiz_questions q
    WHERE NOT EXISTS (
      SELECT 1 FROM public.quiz_run_responses r JOIN public.quiz_runs u ON u.id = r.run_id
      WHERE r.question_id = q.id AND u.student_id = sofia)
    ORDER BY q.id LIMIT 47) x;
  IF coalesce(array_length(qs, 1), 0) < 47 THEN
    RAISE EXCEPTION 'Not enough sample questions';
  END IF;

  INSERT INTO public.quiz_runs (id, student_id, kind, run_key, form, snapshots, started_at, completed_at)
  VALUES
    (r_old, sofia, 'practice-set', 'seed-dishonesty-old', '{}', '[{}]', now() - interval '40 days', now() - interval '40 days' + interval '30 minutes'),
    (r_base, sofia, 'practice-set', 'seed-dishonesty-base', '{}', '[{}]', now() - interval '10 days', now() - interval '10 days' + interval '30 minutes'),
    (r_fast, sofia, 'practice-set', 'seed-dishonesty-fast', '{}', '[{}]', now() - interval '2 days', now() - interval '2 days' + interval '10 minutes'),
    (r_away, sofia, 'daily-ten', 'seed-dishonesty-away', '{}', '[{}]', now() - interval '1 day', now() - interval '1 day' + interval '20 minutes');

  -- 40 and 10 days ago: hard questions mostly wrong, worked through on the page
  FOR i IN 0..27 LOOP
    t := CASE WHEN i < 14 THEN now() - interval '40 days' ELSE now() - interval '10 days' END
         + (i % 14) * interval '2 minutes';
    INSERT INTO public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES (CASE WHEN i < 14 THEN r_old ELSE r_base END, i % 14, 'seed', qs[i + 1], skill, 6,
            CASE WHEN (i < 14 AND i < 4) OR (i >= 14 AND i < 17) THEN 'B' ELSE 'C' END,
            (i < 14 AND i < 4) OR (i >= 14 AND i < 17), 70, t);
    INSERT INTO public.quiz_response_signals (run_id, question_id, student_id, position, active_ms, away_ms, idle_ms, aways, answered_ms, first_pick, last_pick, device, updated_at)
    VALUES (CASE WHEN i < 14 THEN r_old ELSE r_base END, qs[i + 1], sofia, i % 14, 70000, 0, 0, 0, 70000,
            CASE WHEN (i < 14 AND i < 4) OR (i >= 14 AND i < 17) THEN 'B' ELSE 'C' END,
            CASE WHEN (i < 14 AND i < 4) OR (i >= 14 AND i < 17) THEN 'B' ELSE 'C' END, laptop, t);
  END LOOP;

  -- 2 days ago: five hard questions right in about two seconds, three wrong at a normal pace
  FOR i IN 0..7 LOOP
    t := now() - interval '2 days' + i * interval '40 seconds';
    INSERT INTO public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES (r_fast, i, 'seed', qs[i + 29], skill, 6, CASE WHEN i < 5 THEN 'B' ELSE 'C' END, i < 5,
            CASE WHEN i < 5 THEN 2 ELSE 65 END, t);
    INSERT INTO public.quiz_response_signals (run_id, question_id, student_id, position, active_ms, away_ms, idle_ms, aways, answered_ms, first_pick, last_pick, device, updated_at)
    VALUES (r_fast, qs[i + 29], sofia, i, CASE WHEN i < 5 THEN 1700 + i * 200 ELSE 65000 END, 0, 0, 0,
            CASE WHEN i < 5 THEN 1700 + i * 200 ELSE 65000 END,
            CASE WHEN i < 5 THEN 'B' ELSE 'C' END, CASE WHEN i < 5 THEN 'B' ELSE 'C' END, laptop, t);
  END LOOP;

  -- yesterday: every hard question right after time off the page; six first answered wrong
  FOR i IN 0..10 LOOP
    t := now() - interval '1 day' + i * interval '90 seconds';
    INSERT INTO public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at)
    VALUES (r_away, i, 'seed', qs[i + 37], skill, 6, 'B', true, 75, t);
    INSERT INTO public.quiz_response_signals (run_id, question_id, student_id, position, active_ms, away_ms, idle_ms, aways, answered_ms, first_pick, last_pick, changes, device, updated_at)
    VALUES (r_away, qs[i + 37], sofia, i, 12000 + (i * 7) % 11 * 6000, 35000 + i * 2400, 0, 1,
            12000 + (i * 7) % 11 * 6000,
            CASE WHEN i < 6 THEN 'A' ELSE 'B' END, 'B', CASE WHEN i < 6 THEN 1 ELSE 0 END, laptop, t);
  END LOOP;
END $$;
