-- What Karman's AI costs (founder, 2026-12-24): one row a day for each part and model, added to after every
-- call, and read before the next one to stop at the day's cap (src/lib/ai/ledger.ts). It holds counts,
-- tokens and money in millionths of a dollar: nothing anyone said, and nobody's name.
--
-- Safe beside the code that is live before the next deploy: a new table and function it does not use.
-- Rollback: supabase/rollbacks/20261224090000_ai_spend.down.sql
create table if not exists public.ai_spend (
  day date not null,
  job text not null check (char_length(job) between 2 and 40),
  model text not null check (char_length(model) between 2 and 80),
  calls integer not null default 0,
  failed integer not null default 0,
  tokens_in bigint not null default 0,
  tokens_cached bigint not null default 0,
  tokens_out bigint not null default 0,
  micros bigint not null default 0,
  primary key (day, job, model)
);
alter table public.ai_spend enable row level security;
revoke all on public.ai_spend from anon, authenticated;
comment on table public.ai_spend
  is 'What the AI cost each day, by part and model. micros: millionths of a dollar. Server only.';

create or replace function public.add_ai_spend(
  p_day date, p_job text, p_model text, p_failed integer,
  p_tokens_in bigint, p_tokens_cached bigint, p_tokens_out bigint, p_micros bigint
) returns void
language sql
set search_path = ''
as $$
  insert into public.ai_spend as s
    (day, job, model, calls, failed, tokens_in, tokens_cached, tokens_out, micros)
  values (p_day, p_job, p_model, 1, p_failed, p_tokens_in, p_tokens_cached, p_tokens_out, p_micros)
  on conflict (day, job, model) do update set
    calls = s.calls + 1,
    failed = s.failed + excluded.failed,
    tokens_in = s.tokens_in + excluded.tokens_in,
    tokens_cached = s.tokens_cached + excluded.tokens_cached,
    tokens_out = s.tokens_out + excluded.tokens_out,
    micros = s.micros + excluded.micros
$$;
revoke all on function public.add_ai_spend(date, text, text, integer, bigint, bigint, bigint, bigint)
  from public, anon, authenticated;
grant execute on function public.add_ai_spend(date, text, text, integer, bigint, bigint, bigint, bigint)
  to service_role;
