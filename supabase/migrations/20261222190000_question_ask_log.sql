-- The ask bar in an explanation (founder, 2026-12-22): one row per question a student asks, kept only to
-- count the day's limit. What they asked and the answer are not stored. The daily job deletes rows older
-- than two days (src/lib/question-ask/limit.ts).
--
-- Safe beside the code that is live before the next deploy: a new table it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261222190000_question_ask_log.down.sql

CREATE TABLE IF NOT EXISTS public.question_ask_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  student_id text NOT NULL,
  day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS question_ask_log_student_day_idx ON public.question_ask_log (student_id, day);

-- the server reads and writes it; no browser does
ALTER TABLE public.question_ask_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.question_ask_log FROM anon, authenticated;
