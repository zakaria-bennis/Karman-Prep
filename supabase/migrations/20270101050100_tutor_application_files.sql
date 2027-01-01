-- The score report, the resume and every try at a lesson on video. Only where each one stands is written here: the
-- files are in private storage (src/lib/apply/bucket.ts), never in the database.
create table if not exists public.tutor_application_files (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.tutor_applications (id) on delete cascade,
  kind text not null check (kind in ('score', 'resume', 'reading', 'math')),
  -- a lesson is recorded on the page, or chosen from the device where the camera does not work
  way text not null check (way in ('recorded', 'chosen')),
  -- 1, 2, 3: two presses at once cannot both be the same try, and there is a last one
  try smallint not null check (try between 1 and 12),
  -- which of our own questions was shown while it was recorded
  question_id text check (length(question_id) <= 40),
  name text check (length(name) <= 160),
  type text check (length(type) <= 40),
  upload_id text,
  -- {"1": {"etag": "...", "size": 5242880}, ...}: the parts that have arrived
  parts jsonb not null default '{}',
  bytes bigint check (bytes > 0),
  seconds smallint check (seconds between 0 and 600),
  created_at timestamptz not null default now(),
  -- when they pressed Finish, and when the whole file was in and had been checked
  stopped_at timestamptz,
  arrived_at timestamptz,
  unique (application_id, kind, way, try)
);

-- Only the server (service role) reads or writes; no client policy at all.
alter table public.tutor_application_files enable row level security;

-- One part has arrived. In one statement, so two parts at once cannot lose each other. Nothing once it is whole.
create or replace function public.tutor_application_part(p_file uuid, p_n integer, p_etag text, p_size integer)
returns boolean language sql security definer set search_path = '' as $$
  with put as (
    update public.tutor_application_files
    set parts = parts || jsonb_build_object(p_n::text, jsonb_build_object('etag', p_etag, 'size', p_size))
    where id = p_file and arrived_at is null
    returning 1
  )
  select exists (select 1 from put);
$$;
revoke all on function public.tutor_application_part(uuid, integer, text, integer) from public, anon, authenticated;
grant execute on function public.tutor_application_part(uuid, integer, text, integer) to service_role;
