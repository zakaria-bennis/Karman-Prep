-- Karman's own billing page (founder, 2026-12-05: "this page does not look anything like Karman
-- Prep. We need to have our own page version of this"; and "ask why they decided to cancel before
-- they actually cancel").
--
-- 1. A renewing plan set to end at the close of its paid time still reads `active` until then, and
--    the table had no way to say so. The webhook now keeps Stripe's two fields here, so the portal
--    can say "Your plan ends on January 4" instead of "renews".
--      cancel_at_period_end  Stripe's flag: the plan stops at current_period_end.
--      cancel_at             Stripe's set end time, when there is one (Stripe may set this instead
--                            of the flag, for example from its own billing page).
-- 2. plan_cancellations: why a student ended a plan, picked from a short list, with an optional
--    note. One row per cancel; `kept_at` is stamped if they keep the plan after all. Written and read
--    only by the server (service role); students never read it.

alter table public.subscriptions
  add column if not exists cancel_at_period_end boolean not null default false,
  add column if not exists cancel_at timestamptz;

create table if not exists public.plan_cancellations (
  id uuid primary key default gen_random_uuid(),
  -- the Clerk id, as subscriptions.user_id
  user_id text not null,
  stripe_subscription_id text not null,
  plan_id text not null,
  reason text not null check (
    reason in (
      'test_done',
      'too_expensive',
      'not_using',
      'missing',
      'switched',
      'hard_to_use',
      'other'
    )
  ),
  note text check (note is null or char_length(note) <= 500),
  -- the last day of paid time when the cancel was made
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  kept_at timestamptz
);

create index if not exists plan_cancellations_user_idx
  on public.plan_cancellations (user_id, created_at desc);

alter table public.plan_cancellations enable row level security;
-- no policies: only the service role (the server) reads or writes these rows. Row security alone
-- already shuts out the signed-in and anonymous roles; the grants are taken away too, so a policy
-- added by mistake later still opens nothing (review of PR 406, 2026-12-17).
revoke all on table public.plan_cancellations from public, anon, authenticated;
