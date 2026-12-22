-- A session's status draft, kept while it waits for the tutor to review and send it
-- (src/lib/tutor-portal/status-server.ts). Written by the model when the tutor's Zoom transcript
-- arrives or the status page first opens, and by the tutor as they edit. Additive only: the live
-- code never reads these columns, so it is unaffected until the next deploy.
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS status_pending    JSONB,
  ADD COLUMN IF NOT EXISTS status_pending_at TIMESTAMPTZ;

COMMENT ON COLUMN bookings.status_pending IS
  'The status draft awaiting send: {subject, text, picks, polished, fromTranscript, by: auto|tutor}.';
