-- Undo 20270101120000_class_pay.sql. Undo the later ones first, the newest first: 20270101124000, 20270101123000,
-- 20270101122000, 20270101121000. They read what this one takes away. Publish the code from before it first. Class pay already made stays on its
-- sessions. What is lost for good: the old rates and roles, and who said a class was held.
--
-- Write this down before you run it:
--   select classes_from from public.tutor_pay_settings;
-- Put in again, the migration sets classes_from to that new moment, and a class held before it that has no pay yet is
-- never paid. So put back what you wrote down right after it:
--   update public.tutor_pay_settings set classes_from = '<what you wrote down>';
set lock_timeout = '5s';
drop index if exists public.sessions_class_paid_once;
drop trigger if exists users_keep_tutor_rate on public.users;
drop function if exists public.keep_tutor_rate();
drop table if exists public.tutor_rate_changes;
alter table public.sessions drop column if exists held_by, drop column if exists held_at;
alter table public.tutor_pay_settings drop column if exists classes_from;
reset lock_timeout;
