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
