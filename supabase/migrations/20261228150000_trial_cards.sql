-- Which cards have had Pro's free trial (founder, 2026-12-28: one free trial per card). A row holds a coded form
-- of the card or pay account (a keyed hash, src/lib/billing/one-trial.ts), never its number, and the
-- subscription whose trial used it. A row is never changed: a trial that was canceled still counts.
--
-- It names no person. It stays when an account is deleted, with the payment records (the privacy page says so).
--
-- Adds one table. The code live before this neither reads nor writes it.
-- Rollback: supabase/rollbacks/20261228150000_trial_cards.down.sql

create table if not exists public.trial_cards (
  card_hash text primary key check (card_hash ~ '^[0-9a-f]{64}$'),
  stripe_subscription_id text not null unique,
  used_at timestamptz not null default now()
);

-- only the server reads and writes it
alter table public.trial_cards enable row level security;
revoke all on table public.trial_cards from anon, authenticated;
