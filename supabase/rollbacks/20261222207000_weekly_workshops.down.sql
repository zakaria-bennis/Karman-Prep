-- Undo 20261222207000_weekly_workshops.sql. Deploy code without the weekly job first. The workshops
-- already added stay on the calendar; cancel them in the admin if they should go.
DROP INDEX IF EXISTS public.live_events_series_key_idx;
ALTER TABLE public.live_events DROP COLUMN IF EXISTS series_key;
