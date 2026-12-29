-- Which account each of a tutor's connections belongs to, and when it was last seen working (founder,
-- 2026-12-29), so Account and Today open at once with the last answer (src/lib/tutor-connections/).
--   tutor_settings.zoom_*          the Zoom account's email, what its settings last said, when Zoom last answered,
--                                  when it was last asked, when it gave no answer, and when it refused Karman
--   tutor_calendars.checked_at     when Google or Microsoft last answered; sent_at when a change last went there
--   calendar_feed_tokens.fetched_* when a calendar app last read a tutor's subscription link, and whose app it was
--
-- The three tables already have RLS on with no policies and nothing granted to the browser's roles; new columns
-- are covered by that. Safe beside the code that is live before the next deploy: it names the columns it reads,
-- and every new one may be empty.
-- Rollback: supabase/rollbacks/20261229110000_tutor_connections.down.sql
alter table public.tutor_settings
  add column if not exists zoom_account_email text check (char_length(zoom_account_email) <= 320),
  add column if not exists zoom_check jsonb,
  add column if not exists zoom_checked_at timestamptz,
  add column if not exists zoom_tried_at timestamptz,
  add column if not exists zoom_unsure_at timestamptz,
  add column if not exists zoom_lost_at timestamptz;
comment on column public.tutor_settings.zoom_check
  is 'The plan and recording settings Zoom last gave (tutor-portal/zoom-setup.ts ZoomFacts).';

alter table public.tutor_calendars
  add column if not exists checked_at timestamptz,
  add column if not exists sent_at timestamptz;

alter table public.calendar_feed_tokens
  add column if not exists fetched_at timestamptz,
  add column if not exists fetched_by text check (fetched_by in ('apple', 'google', 'microsoft', 'other'));
