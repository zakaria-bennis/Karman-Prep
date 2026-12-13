-- Placeholder questions for an EMPTY capture database only (CI's local Supabase has no question bank).
-- The practice seeds tie each made-up answer to a question id, so without these every demo student shows
-- no practice. Their text never appears on the captured screens. Does nothing where 40 or more questions
-- already exist, so it never touches a database that holds the real bank.
DO $$
BEGIN
  IF (SELECT count(*) FROM public.quiz_questions) >= 40 THEN
    RAISE NOTICE 'site-portal-shots: question bank present, no placeholders added';
    RETURN;
  END IF;
  INSERT INTO public.quiz_questions
    (id, node_id, question_text, raw_question_text, question_type, difficulty, difficulty_level,
     answer_format, correct_answer, explanation_text, subject, topic_cluster, domain, concept_slug,
     display_order, source_pdf, content_hash, publish_status)
  SELECT ('0de1c000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'ma-00',
         'CAPTURE PLACEHOLDER ' || g, 'CAPTURE PLACEHOLDER ' || g, 'math_computation', 'foundational', 1,
         'multiple_choice', 'A', 'Placeholder for screen captures. Not a real SAT question.', 'math',
         'Linear equations (one variable)', 'algebra', 'linear-equations-one-variable', 100 + g,
         'site-capture-fixture', 'site-capture-' || g, 'publish_ready'
  FROM generate_series(1, 48) g
  ON CONFLICT (id) DO NOTHING;
END $$;
