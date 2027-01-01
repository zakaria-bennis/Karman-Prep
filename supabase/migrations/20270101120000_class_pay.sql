-- A Cohort class is paid like an hour of private tutoring (founder, 2027-01-01). Its pay record is its own
-- sessions row, as for a private session (src/lib/tutor-pay/classes.ts). Three things only the database can hold:
--
--   tutor_pay_settings.classes_from   classes that begin from here on are paid. It is the moment this runs, so a
--                                     class held before is never paid by itself.
--   tutor_rate_changes                what a tutor's hourly rate was before each change, so a class is paid at the
--                                     rate of its own day however late its attendance is taken.
--   sessions_class_paid_once          one pay record for one class at one time, even if the day were on the
--                                     calendar twice.
--
-- Safe beside the code that is live before the next deploy: it reads none of them, and no class has pay yet.
-- Rollback: supabase/rollbacks/20270101120000_class_pay.down.sql

alter table public.tutor_pay_settings
  add column if not exists classes_from timestamptz not null default now();
comment on column public.tutor_pay_settings.classes_from is
  'Classes that begin from here on are paid (src/lib/tutor-pay/classes.ts).';

create table if not exists public.tutor_rate_changes (
  id bigint generated always as identity primary key,
  tutor_user_id uuid not null references public.users (id) on delete cascade,
  was numeric(8, 2),
  changed_at timestamptz not null default now()
);
create index if not exists tutor_rate_changes_tutor_idx
  on public.tutor_rate_changes (tutor_user_id, changed_at);
alter table public.tutor_rate_changes enable row level security;
revoke all on public.tutor_rate_changes from anon, authenticated;
comment on table public.tutor_rate_changes is
  'A tutor''s hourly rate before each change. Written by the database. Server only.';

create or replace function public.keep_tutor_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.tutor_rate_changes (tutor_user_id, was) values (old.id, old.hourly_rate);
  return null;
end;
$$;
revoke all on function public.keep_tutor_rate() from public, anon, authenticated;

drop trigger if exists users_keep_tutor_rate on public.users;
create trigger users_keep_tutor_rate
  after update of hourly_rate on public.users
  for each row
  when (old.hourly_rate is distinct from new.hourly_rate)
  execute function public.keep_tutor_rate();

create unique index if not exists sessions_class_paid_once
  on public.sessions (cohort_id, scheduled_start)
  where cohort_id is not null and payout_status <> 'not_eligible';
