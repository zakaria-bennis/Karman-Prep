-- The tutor portal's first-visit tour is taken once (founder, 2026-12-19: "This is a one-time demo
-- tour. They don't need to be able to do it again ... If they haven't started, they can choose to start
-- it on their accounts page"). tour_offered_at is when the welcome was answered, so it opens once;
-- tour_seen_at is when the tour was finished, and until then Account offers it. The practice students
-- of the tour are never saved anywhere.
--
-- Safe beside the code that is live before the next deploy: two new columns it neither reads nor writes.
-- Rollback: supabase/rollbacks/20261220011000_tutor_tour.down.sql

ALTER TABLE public.tutor_settings
  ADD COLUMN IF NOT EXISTS tour_offered_at timestamptz,
  ADD COLUMN IF NOT EXISTS tour_seen_at timestamptz;
