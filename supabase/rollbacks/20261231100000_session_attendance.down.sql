-- Undoes 20261231100000_session_attendance.sql. The times Zoom sent and what he decided are lost; sessions
-- already marked held or missed stay so.
drop table if exists public.session_attendance;
drop table if exists public.session_visits;
