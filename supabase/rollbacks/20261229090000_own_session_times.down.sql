-- Undoes 20261229090000_own_session_times.sql. Sessions added or moved by it keep their times.
drop function if exists public.move_own_sessions(uuid, uuid, uuid[], timestamptz[], timestamptz[]);
drop function if exists public.add_own_sessions(uuid, uuid, timestamptz[], integer);
drop function if exists public.own_session_clash(uuid, timestamptz[], integer[], uuid[]);
