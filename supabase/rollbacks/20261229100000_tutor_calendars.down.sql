-- Undoes 20261229100000_tutor_calendars.sql. Every tutor has to connect their calendar again; the Karman
-- calendars already in Google and Outlook stay there and stop changing.
drop trigger if exists tutor_calendar_session_added on public.tutor_own_sessions;
drop trigger if exists tutor_calendar_session_changed on public.tutor_own_sessions;
drop trigger if exists tutor_calendar_link_changed on public.tutor_settings;
drop trigger if exists tutor_calendar_link_added on public.tutor_settings;
drop trigger if exists tutor_calendar_student_joined on public.tutor_affiliate_redemptions;
drop trigger if exists tutor_calendar_student_left on public.tutor_affiliate_redemptions;
drop function if exists public.tutor_calendar_due();
drop function if exists public.claim_tutor_calendars(uuid, integer);
drop function if exists public.finish_tutor_calendar(uuid, timestamptz, timestamptz, timestamptz, integer);
drop table if exists public.tutor_calendar_events;
drop table if exists public.tutor_calendars;
