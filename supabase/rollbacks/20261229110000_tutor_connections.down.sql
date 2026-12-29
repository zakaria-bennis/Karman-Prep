-- Undoes 20261229110000_tutor_connections.sql. No connection ends; only what was last seen of each is forgotten.
drop function if exists public.keep_zoom_transcript(uuid, text[], text, uuid, uuid, uuid, uuid, uuid);
drop table if exists public.zoom_recordings_kept;
alter table public.tutor_own_sessions drop column if exists transcript_at;
alter table public.calendar_feed_tokens
  drop column if exists fetched_at,
  drop column if exists fetched_by;
alter table public.tutor_calendars
  drop column if exists checked_at,
  drop column if exists sent_at;
alter table public.tutor_settings
  drop column if exists zoom_account_email,
  drop column if exists zoom_check,
  drop column if exists zoom_checked_at,
  drop column if exists zoom_tried_at,
  drop column if exists zoom_unsure_at,
  drop column if exists zoom_lost_at,
  drop column if exists zoom_refresh_until;
