-- Undo 20261220011000_tutor_tour.sql. Every tutor is offered the tour again.
ALTER TABLE public.tutor_settings
  DROP COLUMN IF EXISTS tour_offered_at,
  DROP COLUMN IF EXISTS tour_seen_at;
