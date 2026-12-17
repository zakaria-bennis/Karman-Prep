-- Runner only: 40 invented hard multiple-choice questions with long text and 4 invented typed ones,
-- copied from seed-dev's fake fixture question, so the Worth a look seed has questions to answer.
DO $$
DECLARE
  cols text;
  src uuid;
  i int;
BEGIN
  SELECT id INTO src FROM public.quiz_questions WHERE source_pdf = 'dev-fixture' ORDER BY id LIMIT 1;
  IF src IS NULL THEN RAISE EXCEPTION 'no dev-fixture question to copy'; END IF;
  SELECT string_agg(quote_ident(column_name), ',') INTO cols
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'quiz_questions'
    AND is_generated = 'NEVER' AND column_name NOT IN ('id', 'content_hash', 'display_order');
  FOR i IN 1..44 LOOP
    EXECUTE format(
      'INSERT INTO public.quiz_questions (id, content_hash, display_order, %s) SELECT %L::uuid, %L, %s, %s FROM public.quiz_questions WHERE id = %L',
      cols, format('7e570000-0000-4000-8000-%s', lpad(i::text, 12, '0')), 't-worth-' || i, 1000 + i, cols, src);
  END LOOP;
  UPDATE public.quiz_questions SET
    difficulty_level = 6,
    answer_format = CASE WHEN content_hash IN ('t-worth-41','t-worth-42','t-worth-43','t-worth-44') THEN 'numeric_entry'::question_format ELSE 'multiple_choice'::question_format END,
    question_text = 'Invented practice question for a test picture. ' || repeat('A made-up sentence that only fills space. ', 18)
  WHERE content_hash LIKE 't-worth-%';
END $$;
SELECT count(*) AS invented, bool_and(is_live) AS live FROM public.quiz_questions WHERE content_hash LIKE 't-worth-%';
