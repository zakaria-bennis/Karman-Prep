-- Tutor portal, round three: a tutor's own Zoom account's user id, so a transcript Zoom announces
-- (recording.transcript_completed, which names the meeting's host) finds its tutor.
alter table public.tutor_settings add column if not exists zoom_user_id text;
create unique index if not exists tutor_settings_zoom_user_id_key
  on public.tutor_settings (zoom_user_id) where zoom_user_id is not null;
