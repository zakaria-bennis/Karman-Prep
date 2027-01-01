-- Undo 20270101020000_parent_reports_due.sql. Publish the code from before it first.
drop function if exists public.parent_reports_due(timestamptz, int, boolean);
-- nobody is written to again for a day that was passed over
update public.parent_daily_email_log set status = 'sent' where status = 'skipped';
alter table public.parent_daily_email_log drop constraint if exists parent_daily_email_log_status_check;
alter table public.parent_daily_email_log add constraint parent_daily_email_log_status_check
  check (status in ('sending', 'sent', 'failed'));
alter table public.parent_daily_email_log drop column if exists tries, drop column if exists tried_at;
