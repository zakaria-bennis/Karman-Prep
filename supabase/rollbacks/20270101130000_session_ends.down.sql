-- Undo 20270101130000_session_ends.sql. Sessions stand until their planned end again.
set lock_timeout = '5s';
drop table if exists public.session_ends;
reset lock_timeout;
