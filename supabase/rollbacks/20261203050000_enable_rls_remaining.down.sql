-- Rollback for 20261203050000_enable_rls_remaining.sql. Reopens the 14 tables to the anon and
-- authenticated roles exactly as before (RLS off, Supabase's default grants back). Only run this if
-- the lock broke something; it puts the security hole back.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'revenue_snapshots', 'refunds', 'payout_requests', 'status_email_log', 'webhook_events',
    'notifications', 'sessions', 'failed_emails', 'rejected_questions', 'grader_runs',
    'source_assets', 'answer_key_entries', 'math_repair_records', 'explanation_qa_records'
  ]
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT ALL ON TABLE public.%I TO anon, authenticated', t);
    END IF;
  END LOOP;
END
$$;
