-- Rollback of 20261207200000_daily_candidates.sql. The app falls back to the full Daily 10 read when
-- daily_candidate_ids fails, so this can run before or after the app change is reverted.
do $cron$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'refresh-daily-candidates';
  end if;
end;
$cron$;
drop function if exists public.daily_candidate_ids(text, text[], uuid, integer);
drop function if exists public.refresh_daily_candidates();
drop table if exists public.daily_candidates_meta;
drop table if exists public.daily_candidates;
-- pg_cron is left installed: other jobs may use it.
