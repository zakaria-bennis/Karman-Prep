-- Undoes 20261231170000_workshop_joined.sql. Which workshops students joined is lost, so a class made up at one
-- counts as missed again. Put the code from before it back first: the code that reads the column needs it.
alter table public.live_event_rsvps drop column if exists joined_at;
