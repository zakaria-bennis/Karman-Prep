-- Tutor portal review fix (B5): a Zoom transcript keeps the meeting it came from, and one meeting's
-- recording can belong to one session only, so back to back sessions never share a transcript.
alter table public.session_transcripts add column if not exists zoom_meeting_uuid text;
create unique index if not exists session_transcripts_zoom_meeting_key
  on public.session_transcripts (zoom_meeting_uuid) where zoom_meeting_uuid is not null;
