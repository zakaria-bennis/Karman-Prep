-- Tutor portal, round two (founder, 2026-11-30): the session plan, the tutor's own settings (Zoom,
-- notetaker, linked email), the "always assign after each session" choice per student, and the
-- transcripts or notes a tutor brings in from a session.
--
-- Every table is read and written only by the server with the service role (the tutor portal's
-- actions check the tutor teaches that student or class first), so RLS is on with no policies:
-- no student, parent or browser can read them. Transcripts are private to the tutor and admins.

-- "Teach today": the tutor's ordered plan for the next session with one student or one class.
create table if not exists public.tutor_session_plans (
  id uuid primary key default gen_random_uuid(),
  tutor_user_id uuid not null references public.users(id) on delete cascade,
  student_user_id uuid references public.users(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete cascade,
  -- [{ "skill": "Circles", "why": "Missed 3 of 4", "covered": false }]
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint tutor_session_plans_one_subject check (
    (student_user_id is not null)::int + (cohort_id is not null)::int = 1
  )
);
create unique index if not exists tutor_session_plans_student
  on public.tutor_session_plans (tutor_user_id, student_user_id) where student_user_id is not null;
create unique index if not exists tutor_session_plans_cohort
  on public.tutor_session_plans (tutor_user_id, cohort_id) where cohort_id is not null;
alter table public.tutor_session_plans enable row level security;

-- One row per tutor. Secrets are stored only encrypted (AES-256-GCM with TUTOR_SECRETS_KEY, see
-- src/lib/tutor-portal/secrets.ts); with no key configured the app stores none of them.
create table if not exists public.tutor_settings (
  tutor_user_id uuid primary key references public.users(id) on delete cascade,
  -- a personal meeting link pasted once (https://zoom.us/j/...), used for every session that has
  -- no meeting of its own
  zoom_link text,
  -- Connect Zoom (OAuth): the encrypted token bundle, and when it was connected
  zoom_oauth_enc text,
  zoom_connected_at timestamptz,
  -- Fireflies: the tutor's own API key, encrypted
  fireflies_key_enc text,
  -- Link your email (Google or Microsoft): which one, and the encrypted refresh token
  mail_provider text check (mail_provider in ('google', 'microsoft')),
  mail_address text,
  mail_token_enc text,
  updated_at timestamptz not null default now()
);
alter table public.tutor_settings enable row level security;

-- "Always assign after each session", per tutor and student.
create table if not exists public.tutor_student_prefs (
  tutor_user_id uuid not null references public.users(id) on delete cascade,
  student_user_id uuid not null references public.users(id) on delete cascade,
  auto_homework boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (tutor_user_id, student_user_id)
);
alter table public.tutor_student_prefs enable row level security;

-- A session's transcript or notes, from any notetaker: pasted, uploaded as a text file, or fetched
-- from Fireflies or Zoom. Private to the tutor and admins; never shown to students or parents.
create table if not exists public.session_transcripts (
  id uuid primary key default gen_random_uuid(),
  tutor_user_id uuid not null references public.users(id) on delete cascade,
  student_user_id uuid references public.users(id) on delete cascade,
  cohort_id uuid references public.cohorts(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  session_id uuid references public.sessions(id) on delete set null,
  source text not null check (source in ('paste', 'upload', 'fireflies', 'zoom')),
  body text not null check (char_length(body) between 1 and 200000),
  created_at timestamptz not null default now()
);
create index if not exists session_transcripts_booking on public.session_transcripts (booking_id);
create index if not exists session_transcripts_student
  on public.session_transcripts (tutor_user_id, student_user_id, created_at desc);
alter table public.session_transcripts enable row level security;
