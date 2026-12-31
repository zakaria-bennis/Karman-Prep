-- Undoes 20261231130000_session_recordings.sql. Empty the storage first: without these rows nothing knows
-- which files are in it.
drop table if exists public.session_recordings;
