-- 60 invented students with a busy student's history, to time the roster's check (roster-timing.mts).
-- LOCAL OR CI DATABASE ONLY: it stops when the database holds more than 1,000 questions.
-- Each student: 75 practice sets of 20 over 120 days (1,500 answers, about 750 in the 60 days the
-- check reads, each with what the page kept), 20 older skill practice sessions of 10, and 30 daily
-- challenges. 60 students: 90,000 set answers in all.
DO $$
DECLARE
  qs uuid[];
  n int;
  s int;
  r int;
  sid text;
  run uuid;
  sess uuid;
  base timestamptz;
BEGIN
  IF (SELECT count(*) FROM public.quiz_questions) > 1000 THEN
    RAISE EXCEPTION 'More than 1,000 questions: this is not the sample database';
  END IF;
  SELECT array_agg(id ORDER BY id) INTO qs FROM public.quiz_questions;
  n := coalesce(array_length(qs, 1), 0);
  IF n < 40 THEN
    RAISE EXCEPTION 'Not enough sample questions';
  END IF;
  FOR s IN 1..60 LOOP
    sid := 'synthetic_timing_' || lpad(s::text, 2, '0');
    INSERT INTO public.users (clerk_id, email, first_name, last_name, role)
    VALUES (sid, sid || '@karman.local', 'Timing', 'Student ' || s, 'student')
    ON CONFLICT (clerk_id) DO NOTHING;
    FOR r IN 0..74 LOOP
      run := gen_random_uuid();
      base := now() - interval '120 days' + r * interval '38 hours';
      INSERT INTO public.quiz_runs (id, student_id, kind, run_key, form, snapshots, started_at, completed_at)
      VALUES (run, sid, 'practice-set', 'timing-' || s || '-' || r, '{}', '[{}]', base, base + interval '30 minutes');
      INSERT INTO public.quiz_run_responses (run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, response_time_seconds, answered_at)
      SELECT run, i, 'timing', qs[1 + ((r * 20 + i + s * 7) % n)], 'm-solving-linear-equations', 1 + (i % 7),
             'B', random() < 0.6, 40 + (i * 13) % 80, base + i * interval '80 seconds'
      FROM generate_series(0, 19) i;
      IF base > now() - interval '60 days' THEN
        INSERT INTO public.quiz_response_signals (run_id, question_id, student_id, position, active_ms, away_ms, idle_ms, aways, answered_ms, first_pick, last_pick, device, updated_at)
        SELECT run, qs[1 + ((r * 20 + i + s * 7) % n)], sid, i, (40 + (i * 13) % 80) * 1000, 0, 0, 0,
               (40 + (i * 13) % 80) * 1000, 'B', 'B',
               '{"width":1440,"height":900,"touch":false,"utcOffset":360}', base + i * interval '80 seconds'
        FROM generate_series(0, 19) i;
      END IF;
    END LOOP;
    FOR r IN 0..19 LOOP
      INSERT INTO public.catalog_practice_sessions (student_id, skill_id, snapshots, started_at, completed_at)
      VALUES (sid, 'm-solving-linear-equations', '[{}]', now() - interval '200 days' + r * interval '5 days',
              now() - interval '200 days' + r * interval '5 days' + interval '20 minutes')
      RETURNING id INTO sess;
      INSERT INTO public.catalog_practice_responses (session_id, ordinal, question_id, student_answer, is_correct, response_time_seconds, answered_at)
      SELECT sess, i, qs[1 + ((r * 10 + i + s * 3) % n)], 'B', true, 60, now() - interval '200 days' + r * interval '5 days'
      FROM generate_series(0, 9) i;
    END LOOP;
    INSERT INTO public.daily_challenge_answers (day, subject, student_id, question_id, student_answer, is_correct, answered_at)
    SELECT (now() - d * interval '1 day')::date, 'math', sid, qs[1 + ((d * 3 + s) % n)], 'B', true, now() - d * interval '1 day'
    FROM generate_series(1, 30) d
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;
SELECT 'ROWS', (SELECT count(*) FROM public.quiz_run_responses) AS run_answers,
       (SELECT count(*) FROM public.quiz_response_signals) AS kept,
       (SELECT count(*) FROM public.catalog_practice_responses) AS skill_practice,
       (SELECT count(*) FROM public.daily_challenge_answers) AS challenges,
       (SELECT count(*) FROM public.quiz_questions) AS questions;
