-- Rollback of 20261217040000_private_hour_refunds.sql. Revert the app change first: the refund
-- webhook writes private_hour_purchases.refunded_cents and the Schedule, the booking endpoints and
-- the plan rule read it, so the code from PR 406 fails without it. Code from before PR 406 never
-- names it, so after the revert this is safe at any time. Refunded hours then count again as paid
-- until the column is back.
alter table public.private_hour_purchases
  drop column if exists refunded_cents;
