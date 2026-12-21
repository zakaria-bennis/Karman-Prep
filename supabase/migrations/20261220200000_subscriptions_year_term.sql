-- Pro's 12-month plan (founder, 2026-12-20): Pro is paid by the month, every 3 months, or once for
-- 12 months. This lets subscriptions.billing_term hold 'year' beside 'month' and 'quarter'.
--
-- The check is only widened: every row that was allowed before is still allowed, and no row or
-- column is dropped or changed. Code that does not know 'year' (the commit live when this lands)
-- never writes it and is unaffected.
--
-- Rollback (refused by Postgres while any row holds 'year'):
--   alter table public.subscriptions
--     drop constraint if exists subscriptions_billing_term_check,
--     add constraint subscriptions_billing_term_check
--       check (billing_term in ('month', 'quarter'));

alter table public.subscriptions
  drop constraint if exists subscriptions_billing_term_check,
  add constraint subscriptions_billing_term_check
    check (billing_term in ('month', 'quarter', 'year'));
