-- erase_staff, as 20270101121000_erase_staff_class_pay.sql made it, and it also refuses while a workshop the tutor led
-- has no pay record yet: it was held, or nobody has said so in the week after it (workshops are paid since
-- 20270101123000_workshop_pay.sql). Part 6 is new, and 2 and 3 leave out
-- a class kept as a student's own booking: it never gets a status or pay of its own (20270101122000).
-- Rollback: supabase/rollbacks/20270101124000_erase_staff_workshop_pay.down.sql
create or replace function public.erase_staff(p_user uuid, p_check boolean default false) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  who public.users;
  spot text;
  -- since when they are staff, when it is known: what they wrote before that is a student's
  since timestamptz;
  said public.chat_messages[];
  sent public.direct_messages[];
  owed constant text[] := array['pending', 'requested', 'approved', 'processing', 'failed'];
  by_id constant text[] := array[
    'booking_creation_intents.tutor_id', 'calendar_feed_tokens.user_id', 'chat_channel_reads.user_id',
    'chat_presence.user_id', 'chat_reactions.user_id', 'chat_standing.user_id', 'cohort_members.user_id',
    'live_event_rsvps.user_id', 'mail_log.user_id', 'mail_stops.user_id', 'notifications.user_id',
    'page_studio_helpers.user_id', 'school_members.user_id', 'session_reminder_log.user_id',
    'session_reminder_stops.user_id', 'tutor_calendars.tutor_user_id', 'tutor_private_notes.tutor_user_id',
    'tutor_session_plans.tutor_user_id', 'tutor_settings.tutor_user_id', 'tutor_student_prefs.tutor_user_id'
  ];
begin
  select * into who from public.users where id = p_user for update;
  if not found then
    raise exception 'erase_person: not_found';
  end if;
  if who.role not in ('tutor', 'affiliate_tutor') then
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
    where tutor_id = p_user and status = 'scheduled' and scheduled_end > now()
  ) or exists (
    select 1 from public.sessions
    where tutor_id = p_user and status = 'scheduled' and scheduled_end > now()
  ) then
    raise exception 'erase_person: teaching';
  end if;
  -- Pay, by the rules of src/lib/tutor-pay and src/lib/attendance. The pay of a session is its sessions row, whatever
  -- became of the session: one the student missed is paid too.
  -- 1. The founder has not decided yet what became of a session, so nor whether it is paid.
  if exists (
    select 1 from public.bookings b
    join public.session_attendance a on a.booking_id = b.id
    where b.tutor_id = p_user and b.cohort_id is null and b.status <> 'cancelled' and a.settled_at is null
  ) then
    raise exception 'erase_person: undecided';
  end if;
  -- 2. A session that is over and has no status: the status makes its pay. A class kept as each student's own booking
  --    has neither, here and in 3.
  if exists (
    select 1 from public.bookings b
    left join public.session_attendance a on a.booking_id = b.id
    left join public.sessions s on s.id = b.session_id
    where b.tutor_id = p_user and b.cohort_id is null and b.scheduled_end <= now()
      and b.plan_tier::text not in ('small_group', 'group')
      and b.status not in ('cancelled', 'no_show')
      and not (b.status = 'scheduled' and coalesce(a.outcome, '') in ('tutor_absent', 'not_held'))
      and b.recap_email_sent is not true
      and coalesce(s.payout_status, 'not_eligible') = 'not_eligible'
  ) then
    raise exception 'erase_person: status';
  end if;
  -- 3. A missed session the hourly job has still to pay: it looks seven days back, and pays one only if nobody came.
  if exists (
    select 1 from public.bookings b
    left join public.sessions s on s.id = b.session_id
    where b.tutor_id = p_user and b.cohort_id is null and b.status = 'no_show'
      and b.plan_tier::text not in ('small_group', 'group')
      and b.scheduled_end > now() - interval '7 days'
      and coalesce(s.payout_status, 'not_eligible') = 'not_eligible'
      and not exists (select 1 from public.session_attendance a where a.booking_id = b.id)
      and not exists (
        select 1 from public.bookings o
        where o.session_id = b.session_id and o.status in ('scheduled', 'completed')
      )
  ) then
    raise exception 'erase_person: missed';
  end if;
  -- 4. Pay that is recorded and has not reached them. Pay on hold counts, unless the founder decided that the session
  --    was not held: that is never paid.
  if exists (
    select 1 from public.sessions s
    where s.tutor_id = p_user and s.status <> 'cancelled' and s.payout_status::text = any (owed)
      and not (s.pay_held_at is not null and coalesce((
        select bool_and(coalesce(a.outcome in ('tutor_absent', 'not_held') and a.settled_at is not null, false))
        from public.bookings b
        left join public.session_attendance a on a.booking_id = b.id
        where b.session_id = s.id and b.status <> 'cancelled'
      ), false))
  ) or exists (
    select 1 from public.payout_requests
    where tutor_user_id = p_user and paid_at is null and cancelled_at is null
  ) then
    raise exception 'erase_person: pay';
  end if;
  -- 5. A class that is over and has no pay record yet, for one that is paid (src/lib/tutor-pay/class-rules.ts): it was
  --    held, or it ended less than a week ago and nobody has said. Not for a school's staff: the site pays them nothing.
  if exists (
    select 1 from public.sessions s
    join public.cohorts c on c.id = s.cohort_id
    where s.tutor_id = p_user and c.tier::text = 'small_group' and s.status::text <> 'cancelled'
      and s.payout_status::text = 'not_eligible' and s.scheduled_end <= now()
      and s.scheduled_start >= (select classes_from from public.tutor_pay_settings where id)
      and (
        s.held_at is not null or s.scheduled_end > now() - interval '7 days'
        or exists (select 1 from public.class_attendance a where a.session_id = s.id)
      )
      -- on the calendar twice, and paid
      and not exists (
        select 1 from public.sessions o
        where o.cohort_id = s.cohort_id and o.scheduled_start = s.scheduled_start
          and o.payout_status::text <> 'not_eligible'
      )
  ) and not exists (select 1 from public.school_members where user_id = p_user) then
    raise exception 'erase_person: class';
  end if;
  -- 6. A workshop they led that is over and has no pay record yet (src/lib/tutor-pay/workshops.ts), by the same rules:
  --    it was held, or it ended less than a week ago and nobody has said.
  if exists (
    select 1 from public.live_events e
    left join public.workshop_held h on h.event_id = e.id
    where e.kind = 'workshop' and e.cancelled_at is null
      and coalesce(h.led_by_user_id, e.host_user_id) = p_user
      and coalesce(h.starts_at, e.starts_at) >= (select classes_from from public.tutor_pay_settings where id)
      and (h.event_id is not null or (e.ends_at <= now() and e.ends_at > now() - interval '7 days'))
      and not exists (select 1 from public.sessions s where s.workshop_id = e.id)
  ) and not exists (select 1 from public.school_members where user_id = p_user) then
    raise exception 'erase_person: workshop';
  end if;
  -- after the pay: a tutor can send a status only while the student is still theirs
  if exists (
    select 1 from public.tutor_assignments where tutor_user_id = p_user and ended_at is null
  ) or exists (
    select 1 from public.cohorts
    where tutor_user_id = p_user and status <> 'completed' and archived_at is null
  ) then
    raise exception 'erase_person: students';
  end if;
  if exists (
    select 1 from public.school_members m
    where m.user_id = p_user and m.role = 'admin' and not exists (
      select 1 from public.school_members o
      where o.school_id = m.school_id and o.role = 'admin' and o.user_id <> p_user
    ) and (
      -- a school nobody else uses and nobody pays for has nothing to hand on
      exists (select 1 from public.school_members o where o.school_id = m.school_id and o.user_id <> p_user)
      or exists (select 1 from public.school_seats t where t.school_id = m.school_id and t.removed_at is null)
      or exists (select 1 from public.schools c where c.id = m.school_id and c.stripe_subscription_id is not null)
    )
  ) then
    raise exception 'erase_person: school';
  end if;

  if not p_check then
    -- what they wrote as staff, kept aside: the student's deletion below takes the words of everything they wrote
    select min(account_opened_at) into since from public.tutor_applications where account_user_id = p_user;
    select array_agg(m) into said from public.chat_messages m
      join public.chat_channels ch on ch.id = m.channel_id
      left join public.cohorts c on c.id = ch.cohort_id
      where m.sender_id = p_user and (since is null or m.created_at >= since)
        -- in a class they sat in and did not teach, they wrote as a student
        and not (c.tutor_user_id is distinct from p_user and exists (
          select 1 from public.cohort_members cm where cm.cohort_id = ch.cohort_id and cm.user_id = p_user
        ));
    -- with a student or a parent; with a tutor or with us, they were the student
    select array_agg(m) into sent from public.direct_messages m
      join public.users o on o.id = case when m.sender_id = p_user then m.recipient_id else m.sender_id end
      where p_user in (m.sender_id, m.recipient_id) and o.role in ('student', 'parent')
        and (since is null or m.created_at >= since);
  end if;
  -- erase_person takes a student or a parent, so for a moment they are one. Nobody sees it: it is one transaction.
  update public.users set role = 'student' where id = p_user;
  perform public.erase_person(p_user, p_check);
  update public.users set role = who.role where id = p_user;
  if p_check then
    return;
  end if;
  -- the name shown over them is not put back
  update public.chat_messages m set content = k.content, media_urls = k.media_urls, question = k.question
    from unnest(said) k where m.id = k.id;
  update public.direct_messages m set content = k.content, media_urls = k.media_urls, question = k.question
    from unnest(sent) k where m.id = k.id;

  foreach spot in array by_id loop
    execute format('delete from public.%I where %I = $1', split_part(spot, '.', 1), split_part(spot, '.', 2))
      using p_user;
  end loop;

  -- a class of a school waits for another teacher, as when its admin takes a teacher off
  update public.school_classes set teacher_user_id = null where teacher_user_id = p_user;
  -- an outside tutor's code stops working, and their students are told once that their Pro ended
  update public.tutor_affiliate_codes set retired_at = now() where retired_at is null
    and affiliate_id in (select id from public.tutor_affiliates where tutor_user_id = p_user);
  update public.tutor_affiliate_redemptions set removed_at = now(), removed_by = 'admin' where removed_at is null
    and affiliate_id in (select id from public.tutor_affiliates where tutor_user_id = p_user);
  delete from public.tutor_own_sessions where tutor_user_id = p_user and starts_at > now();
  -- a status they never sent is their own; the words that went out stay (20261231163000_own_status_kept.sql)
  update public.tutor_own_sessions set status_draft = null where tutor_user_id = p_user and status_draft is not null;

  -- their application to teach, by the account it opened or their exact email, and their name in the log about it
  with gone as (
    delete from public.tutor_applications
    where account_user_id = p_user or lower(email) = lower(who.email)
    returning id
  )
  update public.admin_activity set words = 'Deleted' where subject in (select 'apply:' || id from gone);

  delete from public.marketing_leads where lower(email) = lower(who.email);
  delete from public.crm_contacts where contact_key in (lower(btrim(who.email)), 'user:' || p_user);
  delete from public.school_invites where lower(email) = lower(who.email) or accepted_user_id = p_user;
  delete from public.failed_emails where position(lower(who.email) in lower(payload::text)) > 0;
  update public.webhook_events set raw_payload = '{}'::jsonb
    where position(lower(who.email) in lower(raw_payload::text)) > 0;
  update public.sessions set zoom_attended_emails = array_remove(zoom_attended_emails, who.email)
    where who.email = any (zoom_attended_emails);
  update public.admin_activity set words = 'Deleted' where subject like '%' || p_user || '%';

  update public.users set
    email = 'deleted-' || id || '@deleted.invalid', first_name = null, last_name = null, avatar_url = null,
    signup_ip = null, time_zone = null, heard_about_karman = null, email_signature = null, zelle_email = null,
    zelle_phone = null, bank_name = null, cal_oauth_access_token = null, cal_oauth_refresh_token = null,
    cal_oauth_expires_at = null, cal_event_type_id = null, cal_event_type_title = null, cal_connected_at = null,
    erased_at = coalesce(erased_at, now())
    where id = p_user;
end;
$$;

revoke all on function public.erase_staff(uuid, boolean) from public, anon, authenticated;
grant execute on function public.erase_staff(uuid, boolean) to service_role;
