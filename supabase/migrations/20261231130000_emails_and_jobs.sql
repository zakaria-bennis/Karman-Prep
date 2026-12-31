-- Emails that arrive, and jobs that say when they last ran.
--   failed_emails.kind   'mail': an email with a switch (src/lib/mail/post.ts) that was refused waits here too.
--   mail_stops.mails     the emails this reader turned off, by name. Null: all of them, as the link in an email does.
--   job_runs             one row a scheduled job: when it last ran, last went well, and since when it fails.
--
-- Safe beside the code that is live before the next deploy: it writes none of these, and a row with a list in
-- mail_stops is read by it as "all of them", so nobody gets an email they turned off.
-- Rollback: supabase/rollbacks/20261231130000_emails_and_jobs.down.sql
alter table public.failed_emails drop constraint if exists failed_emails_kind_check;
alter table public.failed_emails add constraint failed_emails_kind_check
  check (kind in ('booking_confirmation', 'booking_cancellation', 'booking_reschedule', 'mail'));

alter table public.mail_stops add column if not exists mails text[];

create table if not exists public.job_runs (
  name text primary key,
  ran_at timestamptz not null default now(),
  ok_at timestamptz,
  ms integer,
  error text,
  failing_since timestamptz
);
alter table public.job_runs enable row level security;
revoke all on public.job_runs from anon, authenticated;
grant all on public.job_runs to service_role;
