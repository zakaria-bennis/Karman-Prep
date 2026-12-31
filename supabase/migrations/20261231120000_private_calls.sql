-- The free call before private tutoring, kept as a real appointment (founder, 2026-12-30). Until now a call
-- was words on a marketing_leads row, so two families could be given one time.
--   private_calls   one row a call. `starts_at` to `ends_at` is the call; no two calls still on may overlap,
--                   which the database itself refuses. A canceled call stays, with its day, and frees its time.
--     user_id       the account that booked, when there is one.
--     zone          the family's own time zone, for saying the time back to them; '' when it could not be told.
--     key_hash      the fingerprint of the secret in the family's own link, to move or cancel with no
--                   account. The secret itself is never kept.
--   users.phone     the mobile number a buyer gave with a payment. It was only on the Stripe customer.
--   private_orders  Private hours being bought, one row a purchase, before anybody has to have an account.
--     made_for      'site': a package picked on the site. 'link': the page the founder makes after a call, with
--                   his own hours and discount; it stops at `expires_at` or when he turns it off (`canceled_at`).
--     amount_cents  what is due, worked out by the server when the order is made. paid_cents: what was paid.
--     checkout_id, tap_id   the two open Stripe checkouts (the list of ways, the one-tap buttons).
--     paid_checkout         the one that paid. Only one ever can: it is written once.
--     refunded_at           its whole payment went back: nothing of it waits for anybody.
--   private_order_students  who the hours are for. They wait there until the student has an account (user_id).
--     joined_at     the hours are on that account and everything about it is done. Set with no user_id: the account
--                   was deleted since, so they were given and nobody can take them again.
--     agreed_at     when somebody said yes to the student's Pro plan ending by them. Null: nobody was asked.
--     tried_at      when the hourly job last tried to finish them, so each gets its turn.
--   save_private_order_students   names an unpaid order's students, the check and the write in one step.
--   plan_grants.hours, paid_cents   a package of another size than the plan's own, and what was paid for it.
--   erase_person    deletes the calls, empties the phone, and takes the person out of the orders. As 20261230230000 otherwise, so
--                   this runs after that one.
-- Read and written by the server (service role) only.
--
-- Safe beside the code that is live before the next deploy: a table and a column it does not know, and the
-- function is called the same way. The new code without it: a call says it didn't go through.
-- Rollback: supabase/rollbacks/20261231120000_private_calls.down.sql
create table if not exists public.private_calls (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  name text not null,
  email text not null,
  phone text not null,
  zone text not null default '',
  plan text,
  user_id uuid references public.users (id) on delete set null,
  key_hash text not null unique,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint private_calls_length check (ends_at > starts_at),
  constraint private_calls_one_family exclude using gist
    (tstzrange(starts_at, ends_at) with &&) where (canceled_at is null)
);

create index if not exists private_calls_email_idx on public.private_calls (lower(email));
create index if not exists private_calls_user_idx on public.private_calls (user_id);

alter table public.private_calls enable row level security;
revoke all on public.private_calls from anon, authenticated;

comment on table public.private_calls is 'Free calls booked with the founder. Server only.';

alter table public.users add column if not exists phone text;
comment on column public.users.phone is 'The mobile number this person gave when they paid.';

create table if not exists public.private_orders (
  id uuid primary key default gen_random_uuid(),
  made_for text not null check (made_for in ('site', 'link')),
  pack text check (pack in ('private-10', 'private-20')),
  family text not null default '',
  payer_name text not null default '',
  payer_email text not null,
  payer_phone text,
  payer_id uuid references public.users (id) on delete set null,
  for_self boolean not null default false,
  hours integer not null check (hours between 1 and 100),
  list_cents integer not null check (list_cents > 0),
  off_percent integer check (off_percent between 1 and 99),
  off_cents integer check (off_cents > 0),
  amount_cents integer not null check (amount_cents between 100 and list_cents),
  first_session timestamptz,
  zone text not null default '',
  expires_at timestamptz,
  canceled_at timestamptz,
  stripe_customer_id text,
  checkout_id text,
  tap_id text,
  paid_checkout text unique,
  paid_cents integer,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  constraint private_orders_one_discount check (off_percent is null or off_cents is null),
  constraint private_orders_link_ends check (made_for = 'site' or expires_at is not null)
);
create index if not exists private_orders_payer_idx on public.private_orders (payer_id);
create index if not exists private_orders_email_idx on public.private_orders (lower(payer_email));

create table if not exists public.private_order_students (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.private_orders (id) on delete cascade,
  place integer not null default 0,
  name text not null,
  email text not null,
  hours integer not null check (hours between 1 and 100),
  user_id uuid references public.users (id) on delete set null,
  joined_at timestamptz,
  unique (order_id, place)
);
create unique index if not exists private_order_students_email_idx
  on public.private_order_students (order_id, lower(email)) where email <> '';
create index if not exists private_order_students_user_idx on public.private_order_students (user_id);

alter table public.private_order_students add column if not exists agreed_at timestamptz;
alter table public.private_order_students add column if not exists tried_at timestamptz;

alter table public.private_orders enable row level security;
alter table public.private_order_students enable row level security;
revoke all on public.private_orders, public.private_order_students from anon, authenticated;
comment on table public.private_orders is 'Private hours being bought, with or without an account. Server only.';
comment on table public.private_order_students is 'Who a Private order is for. Server only.';

-- Who an order is for, replaced whole while nobody has paid it. The order's row is held first, and a payment writes
-- that same row, so a payment and a change of student can never cross. False: it was paid already.
create or replace function public.save_private_order_students(
  p_order uuid, p_students jsonb, p_for_self boolean default null
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.private_orders set for_self = coalesce(p_for_self, for_self)
    where id = p_order and paid_checkout is null;
  if not found then
    return false;
  end if;
  delete from public.private_order_students where order_id = p_order;
  insert into public.private_order_students (order_id, place, name, email, hours, user_id)
    select p_order, (s.at - 1)::integer, s.one ->> 'name', lower(s.one ->> 'email'),
      (s.one ->> 'hours')::integer, (s.one ->> 'user_id')::uuid
    from jsonb_array_elements(p_students) with ordinality as s (one, at);
  return true;
end;
$$;
revoke all on function public.save_private_order_students(uuid, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_private_order_students(uuid, jsonb, boolean) to service_role;

alter table public.plan_grants add column if not exists hours integer check (hours between 1 and 100);
alter table public.plan_grants add column if not exists paid_cents integer check (paid_cents >= 0);
comment on column public.plan_grants.hours is 'Hours in this package, when not the plan''s own number.';
comment on column public.plan_grants.paid_cents is 'What was paid for it, when not the plan''s own price.';

create or replace function public.erase_person(p_user uuid, p_check boolean default false) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  who public.users;
  spot text;
  -- tables that know the person by their sign-in's id
  by_clerk constant text[] := array[
    'ai_answer_reports.student_id', 'analytics_events.user_id', 'catalog_practice_sessions.student_id', 'daily_challenge_answers.student_id',
    'exam_sittings.student_id', 'flagged_questions.student_id', 'integrity_dismissals.student_id',
    'integrity_results.student_id', 'learn_checkpoint_attempts.user_id', 'learn_node_status.user_id',
    'portal_rewards.student_id', 'question_ask_log.student_id', 'question_remix_tries.student_id',
    'quiz_attempts.student_id', 'quiz_guard_off.user_id', 'quiz_response_signals.student_id',
    'quiz_runs.student_id', 'review_sets.student_id', 'student_coin_awards.student_id',
    'student_companions.student_id', 'student_point_awards.student_id', 'student_reward_boxes.student_id',
    'student_reward_wear.student_id', 'student_saved_questions.student_id', 'student_skill72_levels.student_id',
    'student_flashcards.student_id', 'sat_date_moves.student_id',
    'student_skill72_reviews.student_id', 'student_skill_levels.student_id', 'student_streak_saves.student_id',
    'tester_plans.user_id', 'time_trial_runs.student_id', 'student_assignments.student_id',
    'voice_turns.student_id',
    'tutor_checkpoint_assignments.student_id', 'tutor_node_overrides.student_id',
    'catalog_assignments.student_clerk_id'
  ];
  -- tables that know the person by our own id
  by_id constant text[] := array[
    'attendance_logs.student_id', 'booking_creation_intents.student_id', 'calendar_feed_tokens.user_id',
    'channel_mutes.student_id', 'chat_channel_reads.user_id', 'chat_presence.user_id', 'chat_reactions.user_id',
    'chat_standing.user_id', 'class_attendance.student_user_id', 'cohort_members.user_id',
    'cohort_waitlist.user_id', 'diagnostic_results.user_id', 'family_message_drafts.parent_user_id',
    'family_message_drafts.student_user_id', 'family_message_triage.parent_user_id',
    'family_message_triage.student_user_id', 'family_messages.parent_user_id', 'family_messages.student_user_id',
    'lesson_progress.user_id', 'live_event_rsvps.user_id', 'mail_log.user_id', 'mail_stops.user_id',
    'moderation_actions.target_student_id', 'notifications.user_id', 'parent_alert_log.parent_user_id',
    'parent_alert_log.student_user_id', 'parent_code_attempts.user_id', 'parent_daily_email_log.parent_user_id',
    'parent_daily_email_log.student_user_id', 'parent_email_settings.parent_user_id',
    'parent_invites.student_user_id', 'parent_session_notes.student_user_id',
    'private_calls.user_id', 'parent_student_links.parent_user_id', 'parent_student_links.student_user_id', 'progress.user_id',
    'school_members.user_id', 'school_nudges.student_user_id', 'school_seats.student_user_id',
    'session_reminder_log.user_id', 'session_reminder_stops.user_id', 'session_transcripts.student_user_id',
    'status_email_log.student_user_id', 'student_daily_email_log.student_user_id',
    'student_email_settings.student_user_id', 'student_invites.parent_user_id', 'student_notes.student_user_id',
    'student_settings.user_id',
    'student_test_dates.user_id', 'study_plan_days.user_id', 'study_plans.user_id', 'tokens.user_id',
    'tutor_affiliate_redemptions.student_user_id', 'tutor_assignments.student_user_id',
    'tutor_homework.student_user_id', 'tutor_notes.student_user_id', 'tutor_parent_messages.parent_user_id',
    'tutor_parent_messages.student_user_id', 'tutor_own_sessions.student_user_id',
    'tutor_private_notes.student_user_id', 'tutor_session_plans.student_user_id',
    'tutor_student_prefs.student_user_id'
  ];
begin
  select * into who from public.users where id = p_user for update;
  if not found then
    raise exception 'erase_person: not_found';
  end if;
  if who.role not in ('student', 'parent') then
    raise exception 'erase_person: role';
  end if;
  if exists (
    select 1 from public.subscriptions
    where user_id = who.clerk_id and stripe_subscription_id like 'sub\_%'
      and status in ('active', 'trialing', 'past_due', 'unpaid') and not cancel_at_period_end
  ) then
    raise exception 'erase_person: plan';
  end if;
  if exists (
    select 1 from public.bookings
    where student_id = p_user and status = 'scheduled' and scheduled_end > now()
  ) then
    raise exception 'erase_person: session';
  end if;
  if exists (
    select 1 from public.pro_guarantee_claims where student_clerk_id = who.clerk_id and status = 'submitted'
  ) or exists (
    select 1 from public.scholarship_claims
    where user_id = p_user and (status in ('submitted', 'approved') or payout_status = 'processing')
  ) then
    raise exception 'erase_person: claim';
  end if;
  if p_check then
    return;
  end if;

  foreach spot in array by_clerk loop
    execute format('delete from public.%I where %I = $1', split_part(spot, '.', 1), split_part(spot, '.', 2))
      using who.clerk_id;
  end loop;
  foreach spot in array by_id loop
    execute format('delete from public.%I where %I = $1', split_part(spot, '.', 1), split_part(spot, '.', 2))
      using p_user;
  end loop;

  -- by email: what the CRM and the forms kept, and invites still waiting
  delete from public.marketing_leads where lower(email) = lower(who.email);
  delete from public.private_calls where lower(email) = lower(who.email);
  update public.private_orders set payer_name = '', payer_email = '', payer_phone = null, family = '', payer_id = null
    where payer_id = p_user or lower(payer_email) = lower(who.email);
  update public.private_order_students set name = '', email = '', user_id = null
    where user_id = p_user or lower(email) = lower(who.email);
  delete from public.crm_contacts where contact_key in (lower(btrim(who.email)), 'user:' || p_user);
  delete from public.school_invites where lower(email) = lower(who.email) or accepted_user_id = p_user;
  delete from public.failed_emails where position(lower(who.email) in lower(payload::text)) > 0;
  -- a parent's email that sits on someone else's row: their student's, a tutor's code, a status email's log
  update public.users set parent_email_collected = null, parent_phone_collected = null
    where lower(parent_email_collected) = lower(who.email);
  update public.tutor_affiliate_redemptions set parent_email = null where lower(parent_email) = lower(who.email);
  update public.status_email_log set recipient_emails = array_remove(recipient_emails, who.email)
    where who.email = any (recipient_emails);
  update public.school_assignments set student_user_ids = array_remove(student_user_ids, p_user)
    where p_user = any (student_user_ids);
  update public.sessions set zoom_attended_emails = array_remove(zoom_attended_emails, who.email)
    where who.email = any (zoom_attended_emails);

  -- past sessions stay, since a tutor was paid for them; what was said in them goes
  update public.webhook_events set raw_payload = '{}'::jsonb
    where booking_id in (select id from public.bookings where student_id = p_user)
      or position(lower(who.email) in lower(raw_payload::text)) > 0;
  update public.booking_reschedule_intents set provider_response = null, callback_response = null
    where booking_id in (select id from public.bookings where student_id = p_user);
  update public.bookings set transcript = null, status_draft = null, status_pending = null, note = null,
    work_on = '{}', zoom_join_url = null, zoom_start_url = null, recap_resend_message_id = null
    where student_id = p_user;

  -- a conversation keeps its shape for the people still in it; the words go, theirs and the ones sent to them
  update public.chat_messages set content = 'Message deleted', media_urls = '{}', question = null,
    display_name_override = null, ai_flag_reason = null, rejection_message = null where sender_id = p_user;
  update public.direct_messages set content = 'Message deleted', media_urls = '{}', question = null,
    ai_flag_reason = null, rejection_message = null where sender_id = p_user or recipient_id = p_user;

  -- a score report and the guarantee's start go, unless money was decided on them: then the scores and the
  -- decision stay with no name on them (the files are already gone)
  if exists (select 1 from public.pro_guarantee_claims where student_clerk_id = who.clerk_id) then
    update public.score_reports set file_name = 'deleted.pdf', storage_path = 'deleted', read_name = null,
      metadata = '{}'::jsonb, flags = '[]'::jsonb, model_note = null, uploaded_by = 'deleted'
      where student_clerk_id = who.clerk_id;
    update public.pro_guarantee_claims set standing = '{}'::jsonb where student_clerk_id = who.clerk_id;
  else
    delete from public.guarantee_start_events
      where start_id in (select id from public.guarantee_starts where student_clerk_id = who.clerk_id);
    delete from public.guarantee_starts where student_clerk_id = who.clerk_id;
    delete from public.pro_guarantees where student_clerk_id = who.clerk_id;
    delete from public.score_reports where student_clerk_id = who.clerk_id;
  end if;
  update public.scholarship_claims set report_file_name = 'deleted.pdf', extracted_name = null,
    check_reasons = '[]'::jsonb, check_metadata = '{}'::jsonb where user_id = p_user;
  update public.plan_cancellations set note = null where user_id = who.clerk_id;

  -- a seat: one never paid for goes; a paid one keeps the payment and loses the people
  delete from public.seat_reservations
    where status = 'started' and (clerk_user_id = who.clerk_id or lower(parent_email) = lower(who.email));
  update public.seat_reservations set student_first_name = null, start_score = null, details = '{}'::jsonb
    where clerk_user_id = who.clerk_id;
  -- a parent with no account of their own could never ask for this, so their contact goes with the student's
  update public.seat_reservations set parent_email = 'deleted', parent_name = null, parent_phone = null
    where clerk_user_id = who.clerk_id and cardinality(parent_clerk_ids) = 0;
  update public.seat_reservations set parent_email = 'deleted', parent_name = null, parent_phone = null,
    details = '{}'::jsonb, parent_clerk_ids = array_remove(parent_clerk_ids, who.clerk_id)
    where lower(parent_email) = lower(who.email) or who.clerk_id = any (parent_clerk_ids);

  update public.admin_activity set words = 'Deleted' where subject like '%' || p_user || '%';

  update public.users set
    email = 'deleted-' || id || '@deleted.invalid', first_name = null, last_name = null, avatar_url = null,
    signup_ip = null, sat_test_date = null, goal_sat_score = null, hs_year = null, recent_sat_math = null,
    recent_sat_reading = null, recent_sat_time_pressure = null, psat_score = null, available_days = null,
    available_times = null, time_zone = null, parent_email_collected = null, parent_phone_collected = null,
    heard_about_karman = null, email_signature = null, zelle_email = null, zelle_phone = null, phone = null, timing_accommodation = 'standard', test_type = null,
    erased_at = coalesce(erased_at, now())
    where id = p_user;
end;
$$;

revoke all on function public.erase_person(uuid, boolean) from public, anon, authenticated;
grant execute on function public.erase_person(uuid, boolean) to service_role;
