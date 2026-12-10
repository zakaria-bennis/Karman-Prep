-- Close the last open read on a table that holds answers (security review, 2026-12-10).
--
-- The first schema (20230101000000_initial_schema.sql) gave public.questions, the original question
-- table with its correct_answer column, a policy that lets anyone read every row
-- ("questions_public_read", USING (true)). With Supabase's default grants that means the public anon
-- key, which ships in every page, can read the table straight from the database's REST address. No
-- code in the app reads public.questions (the live bank is quiz_questions, read on the server with
-- the service role, which this does not touch), so the policy and the anon and authenticated grants
-- go. Row level security stays on, so with no policy nobody but the service role can read it.
--
-- Skips quietly if this database has no public.questions table.
DO $$
BEGIN
  IF to_regclass('public.questions') IS NOT NULL THEN
    DROP POLICY IF EXISTS "questions_public_read" ON public.questions;
    ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON TABLE public.questions FROM anon, authenticated;
  END IF;
END
$$;
