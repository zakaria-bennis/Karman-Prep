-- Undoes 20261231130000_emails_and_jobs.sql. Emails waiting to be tried again are dropped, and so are the choices of
-- readers who turned off some emails and not all.
drop table if exists public.job_runs;
delete from public.mail_stops where mails is not null;
alter table public.mail_stops drop column if exists mails;
delete from public.failed_emails where kind = 'mail';
alter table public.failed_emails drop constraint if exists failed_emails_kind_check;
alter table public.failed_emails add constraint failed_emails_kind_check
  check (kind in ('booking_confirmation', 'booking_cancellation', 'booking_reschedule'));
