-- The home page's question bar (founder, 2026-12-16): one row per question asked, kept only to cap
-- how many a visitor may ask an hour and the whole site a day. No question text and no IP address
-- is stored: the visitor is a keyed one-way hash of their address (an IPv6 address by its /64
-- network) and the day. The daily job deletes rows older than two days (src/lib/site-ask/limit.ts).
create table if not exists public.site_ask_log (
  id bigint generated always as identity primary key,
  visitor text not null,
  created_at timestamptz not null default now()
);

create index if not exists site_ask_log_visitor_time on public.site_ask_log (visitor, created_at desc);
create index if not exists site_ask_log_time on public.site_ask_log (created_at desc);

-- Only the server (service role) reads or writes it.
alter table public.site_ask_log enable row level security;
revoke all on public.site_ask_log from anon, authenticated;
