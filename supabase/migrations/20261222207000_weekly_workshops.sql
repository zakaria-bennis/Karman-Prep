-- The weekly workshop (founder, 2026-12-22): Sundays, 5 pm Central, from January 3, 2027. The daily job
-- (/api/cron/sync-sat-dates, src/lib/workshops/weekly.ts) keeps the coming ones in live_events; this key
-- says which Sunday a row is for, so the job adds each once and never writes over an edited one.
--
-- Safe beside the code that is live before the next deploy: one empty column it does not read.
-- Rollback: supabase/rollbacks/20261222207000_weekly_workshops.down.sql
ALTER TABLE public.live_events ADD COLUMN IF NOT EXISTS series_key text;
-- not a partial index: the job's "leave it if it is there" needs one that covers every row (empty keys
-- never clash)
CREATE UNIQUE INDEX IF NOT EXISTS live_events_series_key_idx ON public.live_events (series_key);
