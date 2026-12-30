-- Undoes 20261230130000_session_move_asks.sql. Asks still waiting are lost; sessions stay where they are.
drop table if exists public.session_move_asks;
