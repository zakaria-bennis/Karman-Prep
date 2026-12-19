-- Two testing tools (founder, 2026-12-18).
--
-- access_codes: a code the founder hands to chosen testers. Typing it in Settings gives that account
-- a plan for free (a plan_grants row, source 'admin', source_ref 'code:<id>'). Only the SHA-256 of
-- the code is kept here, never the code itself, and nothing about it reaches a browser. Redeemed in
-- src/lib/access-codes/redeem.ts.
--   code_hash   hex SHA-256 of the code in capitals with spaces and dashes taken out
--   plan_id     the plan it gives
--   label       what it is for, for the founder
--   max_uses    how many accounts may use it
--   grant_days  how long each grant lasts; null: until revoked
--   expires_at  after this the code is refused; null: no end
--   revoked_at  set to stop the code (grants already given stay until revoked themselves)
--
-- quiz_guard_off: accounts the quiz does not guard (no blur on a screenshot, no blocked keys, no
-- trace mark), so the founder can send pictures of questions. Read in src/lib/integrity/guard-off.ts.
--
-- Additive only: two new tables. Server only (service role): row level security on, no policies.
create table if not exists public.access_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  plan_id text not null check (plan_id in ('practice', 'pro')),
  label text not null,
  max_uses integer not null check (max_uses > 0),
  grant_days integer check (grant_days > 0),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.access_codes enable row level security;

comment on table public.access_codes is
  'Codes that give a plan for free; only the SHA-256 is stored. Rules in src/lib/access-codes/redeem.ts.';

create table if not exists public.quiz_guard_off (
  user_id text primary key,
  note text,
  created_at timestamptz not null default now()
);

alter table public.quiz_guard_off enable row level security;

comment on table public.quiz_guard_off is
  'Clerk ids the quiz does not guard against screenshots. Read in src/lib/integrity/guard-off.ts.';
