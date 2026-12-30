-- A class day can be moved or called off by the admin, and everyone in the class is told once.
--   moved_from      when the day was before its last move, said in the email. Null: never moved.
--   moved_at        when it was moved.
--   called_off_at   when it was called off. The day's status is then 'cancelled'.
--
-- Safe beside the code that is live before the next deploy: three new columns it does not read.
-- Rollback: supabase/rollbacks/20261230220000_class_day_news.down.sql
alter table public.sessions add column if not exists moved_from timestamptz;
alter table public.sessions add column if not exists moved_at timestamptz;
alter table public.sessions add column if not exists called_off_at timestamptz;
