-- Undoes 20261230090000_own_session_no_show.sql. Sessions marked missed read as held again.
alter table public.tutor_own_sessions drop column if exists no_show_at;
