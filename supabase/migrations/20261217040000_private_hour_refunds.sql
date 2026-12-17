-- Extra Private hours that were refunded stop counting (review, 2026-12-17). Stripe's refund webhook
-- now keeps how much of each hours payment came back; the Schedule, the booking endpoints and the
-- plan rule count only the hours still paid for: none after a full refund, and the share left after
-- a partial one (src/lib/bookings/state.ts).
--
-- Adds one column with a default of 0: every existing row reads as not refunded, and no existing row
-- is changed. Safe before or after the code that reads it: the code live today never names it.
alter table public.private_hour_purchases
  add column if not exists refunded_cents integer not null default 0 check (refunded_cents >= 0);
