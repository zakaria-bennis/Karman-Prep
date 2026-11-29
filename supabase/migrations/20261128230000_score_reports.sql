-- Score reports (founder, 2026-11-28). After buying the Cohort or Private tutoring, a student with a
-- real SAT score uploads the College Board score report PDF ("before"); when the new scores come back,
-- they upload again ("after"). The server reads the scores with Claude and checks the file for signs
-- of editing (src/lib/score-reports). The student sees only "received" and the scores read, which they
-- can correct; the verdict and its reasons are for an admin (Admin, Score reports).
--
-- A report belongs to the student's account (student_clerk_id) or, when a parent uploads it from the
-- seat's own page before the student has an account, to the seat (reservation_id). Once the seat is
-- claimed, the portal finds it through seat_reservations.clerk_user_id.

create table if not exists public.score_reports (
  id uuid primary key default gen_random_uuid(),
  student_clerk_id text,
  reservation_id uuid references public.seat_reservations (id) on delete set null,
  kind text not null check (kind in ('before', 'after')),
  -- where the PDF is kept, in the private score-reports bucket
  storage_path text not null unique,
  file_name text not null,
  size_bytes integer not null check (size_bytes > 0 and size_bytes <= 10485760),
  -- who uploaded it: a Clerk id, or 'seat' for the seat's own link
  uploaded_by text not null,
  -- what the file says about itself (producer, creator, dates, saves)
  metadata jsonb not null default '{}'::jsonb,
  -- what was read (null when it could not be read)
  read_total smallint check (read_total is null or read_total between 400 and 1600),
  read_reading_writing smallint check (read_reading_writing is null or read_reading_writing between 200 and 800),
  read_math smallint check (read_math is null or read_math between 200 and 800),
  read_test_date date,
  read_name text,
  -- what the student typed in instead, when they corrected it
  student_total smallint check (student_total is null or student_total between 400 and 1600),
  student_reading_writing smallint check (student_reading_writing is null or student_reading_writing between 200 and 800),
  student_math smallint check (student_math is null or student_math between 200 and 800),
  student_test_date date,
  corrected_at timestamptz,
  -- the check: looks real, or needs a person to look; with each reason and the model's note
  verdict text check (verdict is null or verdict in ('looks-real', 'needs-look')),
  flags jsonb not null default '[]'::jsonb,
  model_note text,
  model text,
  checked_at timestamptz,
  -- an admin's own look, which settles it
  reviewed_by text,
  reviewed_at timestamptz,
  review_verdict text check (review_verdict is null or review_verdict in ('real', 'fake')),
  created_at timestamptz not null default now(),
  check (student_clerk_id is not null or reservation_id is not null)
);

create index if not exists score_reports_student_idx
  on public.score_reports (student_clerk_id, created_at desc);
create index if not exists score_reports_reservation_idx
  on public.score_reports (reservation_id, created_at desc);
create index if not exists score_reports_verdict_idx
  on public.score_reports (verdict, created_at desc);

-- Only the server (service role) reads or writes; no client policy at all.
alter table public.score_reports enable row level security;

-- The PDFs: a private bucket, PDF only, 10 MB a file. Read through short signed links by an admin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('score-reports', 'score-reports', false, 10485760, array['application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "score_reports_service_all" on storage.objects;
create policy "score_reports_service_all"
  on storage.objects for all to service_role
  using (bucket_id = 'score-reports')
  with check (bucket_id = 'score-reports');
