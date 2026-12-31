-- Undoes 20261231230000_school_time.sql. Every school keeps its last day and its students' Pro. What is lost: that a
-- school was marked paid, and that one was closed, so a closed school's staff can open it again.
drop function if exists public.move_school_student(uuid, uuid, uuid, uuid);
drop function if exists public.reopen_school_class(uuid, uuid);
drop function if exists public.close_school(uuid);
drop function if exists public.set_school_time(uuid, date, boolean);
alter table public.schools drop column if exists closed_at;
alter table public.schools drop column if exists paid_at;
