-- Which account each of a tutor's connections belongs to, and when it was last seen working (founder,
-- 2026-12-29), so Account and Today open at once with the last answer (src/lib/tutor-connections/).
--   tutor_settings.zoom_*          the Zoom account's email, what its settings last said, when Zoom last answered,
--                                  when it was last asked, when it gave no answer, and when it refused Karman
--   tutor_settings.zoom_refresh_until  whoever refreshes the Zoom token holds the turn until then: Zoom's refresh
--                                  token works once
--   zoom_recordings_kept           every Zoom recording a kept transcript came from, so none serves two sessions
--   tutor_own_sessions.transcript_at  when its transcript was kept
--   tutor_calendars.checked_at     when Google or Microsoft last answered; sent_at when a change last went there
--   calendar_feed_tokens.fetched_* when a calendar app last read a tutor's subscription link, and whose app it was
--
-- The tables that were here already have RLS on with no policies and nothing granted to the browser's roles; new columns
-- are covered by that. Safe beside the code that is live before the next deploy: it names the columns it reads,
-- and every new one may be empty.
-- Rollback: supabase/rollbacks/20261229110000_tutor_connections.down.sql
alter table public.tutor_settings
  add column if not exists zoom_account_email text check (char_length(zoom_account_email) <= 320),
  add column if not exists zoom_check jsonb,
  add column if not exists zoom_checked_at timestamptz,
  add column if not exists zoom_tried_at timestamptz,
  add column if not exists zoom_unsure_at timestamptz,
  add column if not exists zoom_lost_at timestamptz,
  add column if not exists zoom_refresh_until timestamptz;
comment on column public.tutor_settings.zoom_check
  is 'The plan and recording settings Zoom last gave (tutor-portal/zoom-setup.ts ZoomFacts).';

alter table public.tutor_calendars
  add column if not exists checked_at timestamptz,
  add column if not exists sent_at timestamptz;

alter table public.calendar_feed_tokens
  add column if not exists fetched_at timestamptz,
  add column if not exists fetched_by text check (fetched_by in ('apple', 'google', 'microsoft', 'other'));

alter table public.tutor_own_sessions add column if not exists transcript_at timestamptz;

create table if not exists public.zoom_recordings_kept (
  recording_uuid text primary key,
  -- a transcript that is deleted lets its recordings go
  transcript_id uuid references public.session_transcripts(id) on delete cascade,
  own_session_id uuid references public.tutor_own_sessions(id) on delete cascade,
  check (num_nonnulls(transcript_id, own_session_id) = 1)
);
create index if not exists zoom_recordings_kept_transcript_idx on public.zoom_recordings_kept (transcript_id);
create index if not exists zoom_recordings_kept_own_idx on public.zoom_recordings_kept (own_session_id);
alter table public.zoom_recordings_kept enable row level security;
revoke all on public.zoom_recordings_kept from anon, authenticated;
comment on table public.zoom_recordings_kept
  is 'The Zoom recordings each kept transcript came from. Server only.';
insert into public.zoom_recordings_kept (recording_uuid, transcript_id)
  select zoom_meeting_uuid, id from public.session_transcripts where zoom_meeting_uuid is not null
  on conflict do nothing;
insert into public.zoom_recordings_kept (recording_uuid, own_session_id)
  select zoom_meeting_uuid, id from public.tutor_own_sessions where zoom_meeting_uuid is not null
  on conflict do nothing;

-- Keeps a session's transcript with every recording it came from, all or nothing. False when one of them already
-- serves another session, or an outside tutor's session has its transcript.
create or replace function public.keep_zoom_transcript(
  p_tutor uuid,
  p_recordings text[],
  p_body text,
  p_booking uuid default null,
  p_student uuid default null,
  p_session uuid default null,
  p_cohort uuid default null,
  p_own_session uuid default null
) returns boolean
language plpgsql set search_path = '' as $$
declare
  v_transcript uuid;
begin
  if coalesce(cardinality(p_recordings), 0) = 0 then
    return false;
  end if;
  if p_own_session is not null then
    update public.tutor_own_sessions
      set transcript = p_body, zoom_meeting_uuid = p_recordings[1], transcript_at = now()
      where id = p_own_session and tutor_user_id = p_tutor and transcript is null;
    if not found then
      return false;
    end if;
  else
    insert into public.session_transcripts
      (tutor_user_id, student_user_id, booking_id, cohort_id, session_id, source, zoom_meeting_uuid, body)
      values (p_tutor, p_student, p_booking, p_cohort, p_session, 'zoom', p_recordings[1], p_body)
      returning id into v_transcript;
  end if;
  insert into public.zoom_recordings_kept (recording_uuid, transcript_id, own_session_id)
    select r, v_transcript, p_own_session from unnest(p_recordings) r;
  return true;
exception when unique_violation then
  -- undoes the transcript as well
  return false;
end;
$$;
revoke all on function public.keep_zoom_transcript(uuid, text[], text, uuid, uuid, uuid, uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.keep_zoom_transcript(uuid, text[], text, uuid, uuid, uuid, uuid, uuid)
  to service_role;
