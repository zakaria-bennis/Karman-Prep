-- An outside tutor's status keeps the tutor's own changes until it is sent, and the words that went out after
-- (gaps G20 and G21): leaving the page lost the changes, and a sent status opened as a new draft.
--
-- Safe beside the code that is live before the next deploy: three new columns it neither reads nor writes. A
-- status it sends has no kept words, and opens saying so. The new code also runs without them: nothing is kept.
-- Every one goes with its row when the student or the tutor is erased.
-- Rollback: supabase/rollbacks/20261231163000_own_status_kept.down.sql
alter table public.tutor_own_sessions
  add column if not exists status_draft jsonb,
  add column if not exists status_sent_text text,
  add column if not exists status_sent_how text;

alter table public.tutor_own_sessions
  drop constraint if exists tutor_own_sessions_status_draft_check,
  add constraint tutor_own_sessions_status_draft_check
    check (status_draft is null or (jsonb_typeof(status_draft) = 'object' and pg_column_size(status_draft) <= 20000)),
  drop constraint if exists tutor_own_sessions_status_sent_text_check,
  add constraint tutor_own_sessions_status_sent_text_check
    check (status_sent_text is null or char_length(status_sent_text) <= 8000),
  drop constraint if exists tutor_own_sessions_status_sent_how_check,
  add constraint tutor_own_sessions_status_sent_how_check
    check (status_sent_how is null or status_sent_how in ('karman', 'mail', 'copy'));

comment on column public.tutor_own_sessions.status_draft
  is 'The tutor''s changes to a status not sent yet: {text, homework}, each null when not touched, and which open page saved them ({by, n}), so an older page never writes over newer words.';
comment on column public.tutor_own_sessions.status_sent_text is 'The words that went to the parents.';
comment on column public.tutor_own_sessions.status_sent_how
  is 'karman: emailed from here. mail: opened in the tutor''s own email. copy: copied.';
