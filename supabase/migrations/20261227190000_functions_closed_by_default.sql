-- New functions start closed to the public roles, and four unused write policies go (security sweep,
-- 2026-12-27).
--
-- 20261222209000 closed tables: anon and authenticated hold no table rights, and a new table starts
-- with none. Functions were left as Postgres and Supabase make them: every new one can be run by
-- anyone holding the public key until its own migration remembers to revoke that. All of today's
-- functions do remember. Several take the student as an argument (spend coins, open a reward box,
-- finish an exam, erase a person), so one forgotten revoke would let anyone call
-- /rest/v1/rpc/<name> for any student. Now the default itself is closed, for functions and for
-- sequences, and whatever a public role can still run today is revoked.
--
-- The four policies let a signed-in person write their own rows (their users row with every column,
-- role included; progress; a tutor's notes and homework). No one can use them today: the app never
-- signs a person in to the database, and the roles hold no table rights. They would become a way to
-- make oneself admin the day either of those changed, so they go. Every read policy stays.
--
-- Six views read their tables with their owner's rights. They are marked to read with the caller's,
-- so a grant on one could never show more than the caller may see.
--
-- Safe beside the code live today: every call in the app is made with the service role, which keeps
-- exactly the functions it can run now. The one taken from it on purpose (open_reward_box, in
-- 20261122040100) stays retired. Trigger functions keep working: a trigger does not need the caller
-- to hold EXECUTE.

-- 1. New functions and sequences made by migrations start with nothing for the public roles.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO service_role;

-- 2. What exists today: only the functions this database's own migrations made (not an extension's),
--    so nothing an extension installed in public is changed.
DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS signature,
           has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_runs_it
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prokind IN ('f', 'p')
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.signature);
    IF f.service_runs_it THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.signature);
    END IF;
  END LOOP;
END
$$;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- 3. The four unused write policies.
DO $$
BEGIN
  IF to_regclass('public.users') IS NOT NULL THEN
    DROP POLICY IF EXISTS "users_self_update" ON public.users;
  END IF;
  IF to_regclass('public.progress') IS NOT NULL THEN
    DROP POLICY IF EXISTS "progress_self_write" ON public.progress;
  END IF;
  IF to_regclass('public.tutor_notes') IS NOT NULL THEN
    DROP POLICY IF EXISTS "tutor_notes_owner_all" ON public.tutor_notes;
  END IF;
  IF to_regclass('public.cohort_homework') IS NOT NULL THEN
    DROP POLICY IF EXISTS "homework_tutor_all" ON public.cohort_homework;
  END IF;
END
$$;

-- 4. Views read with the caller's rights.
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
      EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', v);
    END IF;
  END LOOP;
  IF to_regclass('public.tutor_earnings_summary') IS NOT NULL THEN
    REVOKE ALL ON public.tutor_earnings_summary FROM PUBLIC, anon, authenticated;
  END IF;
END
$$;
