-- Applications to teach at Karman (founder, 2026-12-24: a real application, with a video). One row a person,
-- made when the first step is done, so one who stops half way can be written to; 'started' becomes 'new' when
-- it is sent. The resume and the video are in a private bucket, under the application's own id.
create table if not exists public.tutor_applications (
  id uuid primary key default gen_random_uuid(),
  -- the applicant's own key to this row: only the browser that began it can add to it
  key uuid not null default gen_random_uuid(),
  status text not null default 'started'
    check (status in ('started', 'new', 'call', 'accepted', 'declined')),
  name text not null check (length(name) between 1 and 80),
  email text not null check (length(email) between 3 and 254),
  phone text check (phone is null or length(phone) <= 24),
  occupation text check (occupation is null or length(occupation) <= 60),
  subjects text check (subjects is null or length(subjects) <= 40),
  sat_score smallint check (sat_score is null or sat_score between 400 and 1600),
  experience text check (experience is null or length(experience) <= 1500),
  -- how long the video runs, when it was recorded on the page
  video_seconds smallint check (video_seconds is null or video_seconds between 0 and 600),
  note text not null default '' check (length(note) <= 4000),
  decided_by text,
  decided_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tutor_applications_status_idx
  on public.tutor_applications (status, created_at desc);

-- Only the server (service role) reads or writes; no client policy at all.
alter table public.tutor_applications enable row level security;

-- The files: private, a PDF or a video, 50 MB a file. Sent straight from the browser with a signed upload
-- link the server gives out, and read by an admin through short signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tutor-applications', 'tutor-applications', false, 52428800,
  array['application/pdf', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "tutor_applications_service_all" on storage.objects;
create policy "tutor_applications_service_all"
  on storage.objects for all to service_role
  using (bucket_id = 'tutor-applications')
  with check (bucket_id = 'tutor-applications');
