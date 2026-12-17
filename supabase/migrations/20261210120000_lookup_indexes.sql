-- Three lookups the app makes on every visit had no index (launch checklist, Performance, 2026-12-10).
-- Found by comparing every filter and sort in src/ against the indexes in these migrations; every other
-- hot lookup (the question pool, quiz runs, exam sittings, bookings, sessions, plan grants) already has one.
--
--   subscriptions (user_id): the billing page, the Stripe portal, the parent's billing view, the admin's
--     person page and the /portal redirect all read a person's subscriptions by user_id, newest first.
--     The table only had its primary key and stripe_subscription_id.
--   daily_challenge_answers (student_id): coins, the student's context and the admin's counts read one
--     student's answers; the primary key starts with day, so those reads scanned every student's rows.
--   diagnostic_results (user_id): the exam store and the progress glance read one student's results,
--     oldest first; the table only had its primary key.
--
-- Each is small today, so building the index takes a moment and holds no lock worth noticing. All three
-- are "if not exists", so running this twice does nothing.

create index if not exists subscriptions_user_idx
  on public.subscriptions (user_id, created_at desc);

create index if not exists daily_challenge_answers_student_idx
  on public.daily_challenge_answers (student_id, day);

create index if not exists diagnostic_results_user_idx
  on public.diagnostic_results (user_id, taken_at);
