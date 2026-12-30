-- An outside tutor can say a student didn't come (founder, 2026-12-30): the session stays on the Schedule as
-- missed, and no status is asked for. Nothing is charged or paid by it: these are never Karman sessions.
--
-- Safe beside the code that is live before the next deploy: one new column it neither reads nor writes. The
-- new code also runs without it: no session reads as missed, and marking one says it didn't save.
-- Rollback: supabase/rollbacks/20261230090000_own_session_no_show.down.sql
alter table public.tutor_own_sessions add column if not exists no_show_at timestamptz;
comment on column public.tutor_own_sessions.no_show_at
  is 'When the tutor said the student never came. Null: held, or still ahead.';
