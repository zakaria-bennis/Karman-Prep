-- Lock the tables that were created without row level security (security review, 2026-12-03).
--
-- These 14 tables were made with CREATE TABLE and never had RLS switched on, and no migration
-- revoked the default grants, so the public anon key (it ships to the browser for live chat) could
-- read and write them through PostgREST. Nothing in the browser reads them: the server reaches each
-- one through the service role (createAdminClient), which bypasses RLS, so the app is unchanged.
--
-- Each table: RLS on with no policies (deny for anon and authenticated), and the grants to anon and
-- authenticated revoked as a second lock. A table missing from this database is skipped.
--
-- Additive; safe to run twice.
-- Rollback: supabase/rollbacks/20261203050000_enable_rls_remaining.down.sql

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'revenue_snapshots',
    'refunds',
    'payout_requests',
    'status_email_log',
    'webhook_events',
    'notifications',
    'sessions',
    'failed_emails',
    'rejected_questions',
    'grader_runs',
    'source_assets',
    'answer_key_entries',
    'math_repair_records',
    'explanation_qa_records'
  ]
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;
END
$$;
