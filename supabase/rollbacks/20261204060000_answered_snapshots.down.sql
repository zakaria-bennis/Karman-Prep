-- Rollback of 20261204060000_answered_snapshots.sql. Deploy the app without the Mistake Log's
-- `answered_snapshots` read first (src/lib/portal/mistakes.ts reads `snapshots` again), then drop.
-- Nothing was written.

drop function if exists public.answered_snapshots(public.quiz_runs);
drop function if exists public.answered_snapshots(public.catalog_practice_sessions);

notify pgrst, 'reload schema';
