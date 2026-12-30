-- Takes back 20261230060000_analytics_daily.sql. The daily totals are lost; the visit rows stay.
drop function if exists public.analytics_week(timestamptz, timestamptz, text[]);
drop function if exists public.analytics_record(text, jsonb, jsonb);
drop table if exists public.analytics_daily;
create index if not exists analytics_events_name_idx on public.analytics_events (name, occurred_at);
create index if not exists analytics_events_anon_idx on public.analytics_events (anonymous_id) where anonymous_id is not null;
create index if not exists analytics_events_session_idx on public.analytics_events (session_id) where session_id is not null;
