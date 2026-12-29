-- Undoes 20261229110000_tutor_connections.sql. No connection ends; only what was last seen of each is forgotten.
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
  drop column if exists zoom_lost_at;
