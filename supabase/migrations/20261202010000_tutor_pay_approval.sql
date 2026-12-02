-- Tutor pay, approved by the admin (founder, 2026-12-02: "we should have a tutor pay as a place in
-- the admin portal so we can set pay and rates").
--
-- A session's pay record is its sessions row (payout_status, payout_amount, tutor_hours). Sending a
-- status makes it 'pending'. These three columns add the admin's part: his approval, and a hold he
-- can put on one session. They are separate from payout_status on purpose: there, 'approved' already
-- means "sent to Stripe, not yet in the tutor's bank".

alter table public.sessions
  add column if not exists pay_approved_at timestamptz,
  add column if not exists pay_approved_by_user_id uuid references public.users (id) on delete set null,
  add column if not exists pay_held_at timestamptz;

comment on column public.sessions.pay_approved_at is
  'When the admin approved this session''s pay. With approval on (src/lib/tutor-pay/rules.ts), a tutor can pay out only approved sessions.';
comment on column public.sessions.pay_approved_by_user_id is 'The admin who approved it.';
comment on column public.sessions.pay_held_at is
  'When the admin put this session''s pay on hold. A held session cannot be approved or paid out until it is released.';

-- What waits on the admin: pay records made, not yet approved or paid.
create index if not exists sessions_pay_waiting_idx
  on public.sessions (tutor_id)
  where payout_status = 'pending' and pay_approved_at is null;

-- Whether pay waits for the admin's approval. One row, changed by the admin in Money, Tutor pay
-- (founder, 2026-12-02: "I should be able to adjust it ... just at any time"). On by default; the app
-- treats a missing or unreadable row as on, so pay never moves unapproved by accident.
create table if not exists public.tutor_pay_settings (
  id boolean primary key default true check (id),
  needs_approval boolean not null default true,
  updated_by text,
  updated_at timestamptz not null default now()
);

insert into public.tutor_pay_settings (id) values (true) on conflict (id) do nothing;

alter table public.tutor_pay_settings enable row level security;
revoke all on public.tutor_pay_settings from anon, authenticated;

comment on table public.tutor_pay_settings is
  'One row. needs_approval: a tutor can pay out only the sessions the admin approved (src/lib/tutor-pay/setting.ts).';
