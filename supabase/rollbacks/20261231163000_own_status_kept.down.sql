-- Undoes 20261231163000_own_status_kept.sql. Changes not sent yet and the kept copies of sent words are lost;
-- what the parents were told stays in parent_session_notes.
alter table public.tutor_own_sessions
  drop column if exists status_draft,
  drop column if exists status_sent_text,
  drop column if exists status_sent_how;
