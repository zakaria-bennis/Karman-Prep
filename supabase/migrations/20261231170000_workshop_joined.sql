-- When a student pressed Join on a workshop (founder: a class made up at a workshop counts for the
-- guarantee when the student presses Join in the portal; the tutor marks nothing).
--   live_event_rsvps.joined_at   the first press; null while they only saved a spot.
-- Read by src/lib/guarantee/make-up.ts.
--
-- Additive only: one new column, empty for every row there is. Safe beside the code that is live before the
-- next deploy, which does not know it.
-- Rollback: supabase/rollbacks/20261231170000_workshop_joined.down.sql
alter table public.live_event_rsvps add column if not exists joined_at timestamptz;
comment on column public.live_event_rsvps.joined_at is 'When the student first pressed Join in the portal.';
