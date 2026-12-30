-- ============================================================
-- A school class that meets on Zoom (founder, 2026-12-30: "A Join button"). One new column that may be
-- empty, so the site as it was goes on working; no row changes.
--
-- school_classes.meeting: {"url", "days", "at", "minutes", "zone"} as src/lib/school/meeting.ts checks it
-- before it is written and again as it is read: the Zoom link, the days it meets (0 Sunday to 6 Saturday),
-- the time it starts on the clock of a time zone, and how long it is. Empty: the class does not meet on
-- Zoom, and its students see no button.
--
-- To undo: alter table public.school_classes drop column meeting;
-- ============================================================

ALTER TABLE public.school_classes ADD COLUMN IF NOT EXISTS meeting jsonb;

ALTER TABLE public.school_classes DROP CONSTRAINT IF EXISTS school_classes_meeting_object;
ALTER TABLE public.school_classes
  ADD CONSTRAINT school_classes_meeting_object
  CHECK (meeting IS NULL OR (jsonb_typeof(meeting) = 'object' AND octet_length(meeting::text) < 2000));

COMMENT ON COLUMN public.school_classes.meeting IS
  'The class''s Zoom link, days, time and length; null when it does not meet on Zoom.';
