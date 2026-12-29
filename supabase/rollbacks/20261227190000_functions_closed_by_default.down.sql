-- Undo of 20261227190000_functions_closed_by_default.sql: new functions and sequences get Postgres's
-- and Supabase's default rights again, the six views read with their owner's rights, and the four
-- write policies come back as they were first written. As with
-- 20261222209000_public_roles_hold_no_tables.down.sql, the rights on the functions and sequences that
-- exist stay revoked: nothing in the app uses them, and granting them all would open the ones earlier
-- migrations closed. If one function is ever needed, grant that one:
--   GRANT EXECUTE ON FUNCTION public.<name>(<arguments>) TO anon;
ALTER DEFAULT PRIVILEGES GRANT EXECUTE ON FUNCTIONS TO PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;

DO $$
DECLARE
  v text;
BEGIN
  FOREACH v IN ARRAY ARRAY[
    'active_cohort_for_student',
    'quiz_questions_live',
    'quiz_questions_phase3_signals',
    'quiz_questions_phase5_signals',
    'quiz_questions_phase6_signals',
    'quiz_questions_phase7_signals'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = v AND c.relkind = 'v'
    ) THEN
      EXECUTE format('ALTER VIEW public.%I RESET (security_invoker)', v);
    END IF;
  END LOOP;
END
$$;

DROP POLICY IF EXISTS "users_self_update" ON public.users;
CREATE POLICY "users_self_update" ON public.users
  FOR UPDATE USING (clerk_id = auth.jwt() ->> 'sub');

DROP POLICY IF EXISTS "progress_self_write" ON public.progress;
CREATE POLICY "progress_self_write" ON public.progress
  FOR ALL USING (user_id IN (SELECT id FROM public.users WHERE clerk_id = auth.jwt() ->> 'sub'));

DROP POLICY IF EXISTS "tutor_notes_owner_all" ON public.tutor_notes;
CREATE POLICY "tutor_notes_owner_all" ON public.tutor_notes
  FOR ALL
  USING (tutor_user_id IN (SELECT id FROM public.users WHERE clerk_id = auth.jwt() ->> 'sub'))
  WITH CHECK (tutor_user_id IN (SELECT id FROM public.users WHERE clerk_id = auth.jwt() ->> 'sub'));

DROP POLICY IF EXISTS "homework_tutor_all" ON public.cohort_homework;
CREATE POLICY "homework_tutor_all" ON public.cohort_homework
  FOR ALL
  USING (
    cohort_id IN (
      SELECT id FROM public.cohorts
      WHERE tutor_user_id IN (SELECT id FROM public.users WHERE clerk_id = auth.jwt() ->> 'sub')
    )
  )
  WITH CHECK (
    cohort_id IN (
      SELECT id FROM public.cohorts
      WHERE tutor_user_id IN (SELECT id FROM public.users WHERE clerk_id = auth.jwt() ->> 'sub')
    )
  );
