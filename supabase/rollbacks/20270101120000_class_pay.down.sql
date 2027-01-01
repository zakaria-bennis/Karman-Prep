-- Undo 20270101120000_class_pay.sql. Publish the code from before it first. Class pay already made stays on its
-- sessions; the old rates are lost.
drop index if exists public.sessions_class_paid_once;
drop trigger if exists users_keep_tutor_rate on public.users;
drop function if exists public.keep_tutor_rate();
drop table if exists public.tutor_rate_changes;
alter table public.tutor_pay_settings drop column if exists classes_from;
