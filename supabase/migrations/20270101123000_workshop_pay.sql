-- A workshop that was held is paid like a class (founder, 2027-01-01: "The usual hourly rate, like a class"). Its pay
-- record is a sessions row of its own, so it is approved, held and paid out as the others are
-- (src/lib/tutor-pay/workshops.ts). It begins with the classes: tutor_pay_settings.classes_from.
--
--   workshop_held          the workshop was held: who said so and when, who led it, and its planned time, as they were
--                          at that moment. One row for each workshop, so it is said once; changing the workshop
--                          afterwards changes nothing here.
--   sessions.workshop_id   the workshop a pay record is for. Unique, so a workshop is paid once whatever the code does.
--
-- Safe beside the code that is live before the next deploy: it reads neither.
-- Rollback: supabase/rollbacks/20270101123000_workshop_pay.down.sql

set lock_timeout = '5s';

create table if not exists public.workshop_held (
  event_id uuid primary key references public.live_events (id),
  held_at timestamptz not null default now(),
  held_by_user_id uuid references public.users (id) on delete set null,
  led_by_user_id uuid not null references public.users (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at)
);
create index if not exists workshop_held_led_by_idx on public.workshop_held (led_by_user_id);
alter table public.workshop_held enable row level security;
revoke all on table public.workshop_held from public, anon, authenticated, service_role;
grant select, insert on table public.workshop_held to service_role;
comment on table public.workshop_held is
  'A workshop that was held: who said so, who led it and its planned time, fixed at that moment. Server only.';

alter table public.sessions
  add column if not exists workshop_id uuid references public.live_events (id);
comment on column public.sessions.workshop_id is
  'The workshop this row is the pay of (src/lib/tutor-pay/workshops.ts). Null for a Private session and a class.';
create unique index if not exists sessions_workshop_paid_once
  on public.sessions (workshop_id) where workshop_id is not null;

reset lock_timeout;
