-- Undo of 20261210070000_close_legacy_questions_read.sql: puts the read policy back. As with
-- 20261203050000_enable_rls_remaining.down.sql, the anon and authenticated grants stay revoked,
-- since nothing in the app reads this table with them and re-granting would only reopen the hole.
DO $$
BEGIN
  IF to_regclass('public.questions') IS NOT NULL THEN
    DROP POLICY IF EXISTS "questions_public_read" ON public.questions;
    CREATE POLICY "questions_public_read" ON public.questions FOR SELECT USING (true);
  END IF;
END
$$;
