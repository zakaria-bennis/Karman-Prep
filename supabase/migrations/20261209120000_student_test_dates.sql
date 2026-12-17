-- A student's chosen SAT dates, one row each (part D of the dates work, D-1). Today every account holds
-- one date, in users.sat_test_date; this table will let a student hold several (D-5) and record who added
-- or removed each one (D-6). Nothing reads it yet: the app keeps reading users.sat_test_date, and the one
-- writer of the date (src/lib/student/save-sat-date.ts) writes both.
--
-- Additive only, so the live Worker is unaffected while it runs against this schema: it reads and writes
-- users.sat_test_date and never this table. A date it saves before the next deploy reaches this table
-- through the reconcile in the D-5 migration, which runs before anything reads the table. No trigger on
-- users (orchestrator, 2026-12-09).
--
-- Access: service role only for now. The end state (D-5): a student may select their own rows; every
-- write stays in server code (students, tutors, parents and admins each through their own checked action).

create table if not exists public.student_test_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  test_date date not null,
  source text not null check (source in
    ('legacy', 'student', 'onboarding', 'reserve', 'tutor', 'admin', 'booking', 'purchase')),
  added_by uuid references public.users(id) on delete set null,
  added_at timestamptz not null default now(),
  removed_by uuid references public.users(id) on delete set null,
  removed_at timestamptz
);

-- one live row per student and date; a removed row stays as history
create unique index if not exists student_test_dates_live
  on public.student_test_dates (user_id, test_date) where removed_at is null;

alter table public.student_test_dates enable row level security;
revoke all on public.student_test_dates from anon, authenticated;
grant all on public.student_test_dates to service_role;

-- every saved date today, passed ones included (they stay as history and are never offered)
insert into public.student_test_dates (user_id, test_date, source, added_at)
select id, sat_test_date, 'legacy', now()
from public.users
where sat_test_date is not null
on conflict do nothing;
