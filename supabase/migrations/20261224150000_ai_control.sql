-- The founder's page for the AI, and "This looks wrong" (founder, 2026-12-24;
-- docs/superpowers/specs/2026-12-24-ai-seven-features.md).
--
-- admin_switches: one row for each part of the AI (src/lib/ai/parts.ts). staff_only: on for admin accounts
-- alone, to try a part first. No row is off, so nothing here turns anything on.
--
-- ai_answer_reports: a student says one of the tutor's answers looks wrong. It keeps what was asked and
-- answered, since answers are not kept anywhere else, and the notes set aside until it is decided. Deleted 90
-- days after that, and with the account.
--
-- question_corrections: what is right about a question the tutor once had wrong, told to the tutor whenever
-- anyone asks about it. The founder's words, with no person in them, naming a choice by the question's own letter. question_id is the bank's question or a
-- remix, so it points at neither table.
--
-- Safe beside the code that is live before the next deploy: it reads on_value of its own two keys only, uses
-- neither new table, and calls erase_person as before.
-- Rollback: supabase/rollbacks/20261224150000_ai_control.down.sql
alter table public.admin_switches
  add column if not exists staff_only boolean not null default false;
alter table public.admin_switches drop constraint if exists admin_switches_key_check;
alter table public.admin_switches
  add constraint admin_switches_key_check check (key in (
    'hide_generated', 'show_graded_generated', 'generate_on_demand',
    'ai_tutor', 'ai_voice', 'ai_work', 'ai_remix', 'ai_session'
  ));
comment on column public.admin_switches.staff_only is 'While on: for admin accounts alone. Read for the ai_ keys only.';

create table if not exists public.ai_answer_reports (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  question_id uuid not null,
  remix_id uuid,
  skill_id text check (skill_id is null or char_length(skill_id) <= 80),
  -- the order this student had the choices in: the "B" they ask about is theirs
  seed text check (seed is null or char_length(seed) <= 200),
  asked text not null check (char_length(asked) between 1 and 400),
  reply text not null check (char_length(reply) between 1 and 4000),
  taken jsonb not null default '[]'::jsonb check (jsonb_typeof(taken) = 'array'),
  state text not null default 'waiting' check (state in ('waiting', 'wrong', 'right')),
  words text check (words is null or char_length(words) between 1 and 600),
  decided_by text,
  decided_at timestamptz,
  told_at timestamptz,
  created_at timestamptz not null default now(),
  constraint ai_answer_reports_decided check ((state = 'waiting') = (decided_at is null))
);
-- the same answer pressed twice is one report
create unique index if not exists ai_answer_reports_once
  on public.ai_answer_reports (student_id, question_id, md5(asked || E'\n' || reply));
create index if not exists ai_answer_reports_waiting
  on public.ai_answer_reports (created_at desc) where state = 'waiting';
create index if not exists ai_answer_reports_decided_idx on public.ai_answer_reports (decided_at);
alter table public.ai_answer_reports enable row level security;
revoke all on public.ai_answer_reports from anon, authenticated;
comment on table public.ai_answer_reports
  is 'Tutor answers a student said look wrong. wrong/right: what the founder decided about the answer. Server only.';

create table if not exists public.question_corrections (
  report_id uuid primary key,
  question_id uuid not null,
  words text not null check (char_length(words) between 1 and 600),
  made_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists question_corrections_question
  on public.question_corrections (question_id, created_at desc);
alter table public.question_corrections enable row level security;
revoke all on public.question_corrections from anon, authenticated;
comment on table public.question_corrections
  is 'What is right about a question the tutor once had wrong. Told to the tutor. No person in it. Server only.';

-- erase_person as in 20261223160000, with ai_answer_reports.student_id added to the tables it empties.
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
    'parent_student_links.parent_user_id', 'parent_student_links.student_user_id', 'progress.user_id',
    'school_members.user_id', 'school_nudges.student_user_id', 'school_seats.student_user_id',
    'session_reminder_log.user_id', 'session_reminder_stops.user_id', 'session_transcripts.student_user_id',
    'status_email_log.student_user_id', 'student_daily_email_log.student_user_id',
    'student_email_settings.student_user_id', 'student_invites.parent_user_id', 'student_notes.student_user_id',
    'student_settings.user_id',
    'student_test_dates.user_id', 'study_plan_days.user_id', 'study_plans.user_id', 'tokens.user_id',
    'tutor_affiliate_redemptions.student_user_id', 'tutor_assignments.student_user_id',
    'tutor_homework.student_user_id', 'tutor_notes.student_user_id', 'tutor_own_sessions.student_user_id',
    'tutor_private_notes.student_user_id', 'tutor_session_plans.student_user_id',
    'tutor_student_prefs.student_user_id'
  ];
begin
  select * into who from public.users where id = p_user for update;
  if not found then
    raise exception 'erase_person: not_found';
  end if;
  if who.erased_at is not null then
    return;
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
    heard_about_karman = null, email_signature = null, zelle_email = null, zelle_phone = null, timing_accommodation = 'standard', test_type = null,
    erased_at = now()
    where id = p_user;
end;
$$;

revoke all on function public.erase_person(uuid, boolean) from public, anon, authenticated;
grant execute on function public.erase_person(uuid, boolean) to service_role;
