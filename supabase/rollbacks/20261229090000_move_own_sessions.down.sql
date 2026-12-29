-- Undoes 20261229090000_move_own_sessions.sql. Sessions already moved keep their new times.
drop function if exists public.move_own_sessions(uuid, uuid, uuid[], timestamptz[], timestamptz[]);
