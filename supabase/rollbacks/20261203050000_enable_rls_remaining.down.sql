-- Rollback for 20261203050000_enable_rls_remaining.sql. Turns row level security back off on the
-- 14 tables and leaves the anon and authenticated grants revoked, on purpose.
--
-- Why no grants come back:
-- * Seven of the tables had no anon or authenticated grants even before that migration:
--   answer_key_entries (revoked by 20261005201146) and explanation_qa_records, failed_emails,
--   grader_runs, math_repair_records, rejected_questions and source_assets (revoked by
--   20261005203921). Granting on them would open them wider than they ever were, answer keys included.
-- * The other seven (revenue_snapshots, refunds, payout_requests, status_email_log, webhook_events,
--   notifications, sessions) held only Supabase's default grants. Nothing in the app reads or writes
--   any of the 14 with the anon or signed-in browser client: the server uses the service role, which
--   ignores both RLS and these grants. Re-granting would only reopen the hole and fix nothing.
--
-- If a real need ever turns up for one of those seven, grant on that table alone, in a new
-- migration, with a policy. Never re-grant the first seven.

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
    END IF;
  END LOOP;
END
$$;
