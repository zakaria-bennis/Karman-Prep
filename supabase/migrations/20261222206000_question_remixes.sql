-- The question remix (founder, 2026-12-22): a new question made from one a student missed, testing the same
-- idea at the same difficulty, with its own explanation (src/lib/remix).
--
-- Kept apart from quiz_questions on purpose: a remix is never part of the bank, no pool, plan, test or
-- count can draw it, and only the student it was made for (or one who missed the same question) is given it.
-- question_remixes holds each one that was asked for; question_remix_tries holds who got it and how they did.
--
-- Safe beside the code that is live before the next deploy: new tables it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222206000_question_remixes.down.sql

CREATE TABLE IF NOT EXISTS public.question_remixes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- counts places in a day: of several asked for at the same moment, only the first ones fit
  seq bigint GENERATED ALWAYS AS IDENTITY,
  source_question_id uuid NOT NULL,
  skill72 text NOT NULL,
  asked_by text NOT NULL,
  day date NOT NULL,
  status text NOT NULL DEFAULT 'making' CHECK (status IN ('making', 'ready', 'failed', 'pulled')),
  -- what the student sees before answering; what grades it; its explanation in parts; what the readers said
  question jsonb,
  answer jsonb,
  explanation jsonb,
  record jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  ready_at timestamptz,
  CONSTRAINT question_remixes_ready_is_whole CHECK (
    status <> 'ready' OR (question IS NOT NULL AND answer IS NOT NULL AND explanation IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS question_remixes_source_idx
  ON public.question_remixes (source_question_id, status);
CREATE INDEX IF NOT EXISTS question_remixes_asked_idx ON public.question_remixes (asked_by, day);
-- everyone's of a day are counted too: a day has a top price
CREATE INDEX IF NOT EXISTS question_remixes_day_idx ON public.question_remixes (day);

CREATE TABLE IF NOT EXISTS public.question_remix_tries (
  student_id text NOT NULL,
  remix_id uuid NOT NULL REFERENCES public.question_remixes (id) ON DELETE CASCADE,
  source_question_id uuid NOT NULL,
  answer text,
  is_correct boolean,
  given_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  -- the student said something is wrong with it: it is pulled, and given to nobody else
  problem text CHECK (problem IS NULL OR char_length(problem) <= 500),
  PRIMARY KEY (student_id, remix_id)
);
CREATE INDEX IF NOT EXISTS question_remix_tries_source_idx
  ON public.question_remix_tries (student_id, source_question_id);

-- the server reads and writes both; no browser does
ALTER TABLE public.question_remixes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_remix_tries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.question_remixes FROM anon, authenticated;
REVOKE ALL ON TABLE public.question_remix_tries FROM anon, authenticated;
