-- Undo 20270101125000_pay_held_for.sql. Publish the code from before it first. The holds themselves stay on.
set lock_timeout = '5s';
alter table public.sessions drop column if exists pay_held_for;
reset lock_timeout;
