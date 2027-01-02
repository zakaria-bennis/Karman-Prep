-- A Cohort class is paid like an hour of private tutoring (founder, 2027-01-01). Its pay record is its own
-- sessions row, as for a private session (src/lib/tutor-pay/classes.ts). Four things only the database can hold:
--
--   tutor_pay_settings.classes_from   classes that begin from here on are paid. It is the moment this runs, so a
--                                     class held before is never paid by itself.
--   sessions.held_at, held_by         the class was held: who said so, and when, set once. Taking the attendance
--                                     says it, and so does the tutor of a class with nobody in it.
--   tutor_rate_changes                what a tutor's hourly rate and role were before each change, so a class is paid
--                                     by its own day however late its attendance is taken.
--   sessions_class_paid_once          one pay record for one class at one time, even if the day were on the
--                                     calendar twice.
--
-- Safe beside the code that is live before the next deploy: it reads none of them, and no class has pay yet.
-- Rollback: supabase/rollbacks/20270101120000_class_pay.down.sql

set lock_timeout = '5s';

alter table public.tutor_pay_settings
  add column if not exists classes_from timestamptz not null default now();
comment on column public.tutor_pay_settings.classes_from is
  'Classes that begin from here on are paid (src/lib/tutor-pay/classes.ts).';

alter table public.sessions
  add column if not exists held_at timestamptz,
  add column if not exists held_by uuid references public.users (id) on delete set null;
comment on column public.sessions.held_at is
  'When somebody said this class was held: its attendance, or the tutor of a class with nobody in it. Set once.';

create table if not exists public.tutor_rate_changes (
  id bigint generated always as identity primary key,
  tutor_user_id uuid not null references public.users (id) on delete cascade,
  was numeric(8, 2),
  role_was text,
  changed_at timestamptz not null default now()
);
create index if not exists tutor_rate_changes_tutor_idx
  on public.tutor_rate_changes (tutor_user_id, changed_at);
alter table public.tutor_rate_changes enable row level security;
revoke all on table public.tutor_rate_changes from public, anon, authenticated, service_role;
revoke all on sequence public.tutor_rate_changes_id_seq from public, anon, authenticated, service_role;
grant select on table public.tutor_rate_changes to service_role;
comment on table public.tutor_rate_changes is
  'A tutor''s hourly rate and role before each change. Written by the database. Server only.';

create or replace function public.keep_tutor_rate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.tutor_rate_changes (tutor_user_id, was, role_was)
    values (old.id, old.hourly_rate, old.role);
  return null;
end;
$$;
revoke all on function public.keep_tutor_rate() from public, anon, authenticated;

drop trigger if exists users_keep_tutor_rate on public.users;
create trigger users_keep_tutor_rate
  after update of hourly_rate, role on public.users
  for each row
  when (old.hourly_rate is distinct from new.hourly_rate
    or (old.role is distinct from new.role and 'tutor' in (old.role, new.role)))
  execute function public.keep_tutor_rate();

create unique index if not exists sessions_class_paid_once
  on public.sessions (cohort_id, scheduled_start)
  where cohort_id is not null and payout_status <> 'not_eligible';

reset lock_timeout;
