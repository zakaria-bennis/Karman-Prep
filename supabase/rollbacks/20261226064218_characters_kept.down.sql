-- Forgets which characters were unlocked: each is then worked out from its challenge again.
drop function if exists public.portal_unlock(text, text[]);
alter table public.portal_rewards drop column if exists unlocked;
