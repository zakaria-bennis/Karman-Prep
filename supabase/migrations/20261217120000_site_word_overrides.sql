-- Live words (founder, 2026-12-17): from the Page Studio, a word change on a marketing page can be
-- put live, so visitors see it without a deploy. The written words stay in
-- src/lib/marketing/site-copy.ts; a live change is laid over one place in them (a "slot": a section,
-- a label, and within a list the item and part). Rules and locks: src/lib/live-words/slots.ts.
--
-- site_word_overrides  every change ever put live, kept for history: live, replaced (a newer change
--                      to the same slot went live), undone, or out_of_date (the code's words changed
--                      after it was made, so the code's words win). At most one live per slot.
-- site_word_settings   who can put words live: 'admin' (only the founder, the default) or 'helpers'.
-- site_word_settings_log  every change to that setting: who, when, and to what.
--
-- Additive only: three new tables and three functions. Read and written by the server (service role)
-- after a check of the caller; nobody reaches them directly, so row level security is on with no
-- policies and the functions are for the service role only.

create table if not exists public.site_word_overrides (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  section integer not null check (section > 0),
  label text not null check (char_length(label) between 1 and 60),
  item integer not null default -1 check (item >= -1),
  part integer not null default -1 check (part >= -1),
  -- the words now shown, the words the page showed before, and the code's words when it was made
  new_text text not null check (char_length(new_text) between 1 and 2000),
  replaced_text text not null,
  code_text text not null,
  note_id uuid references public.page_review_notes (id) on delete set null,
  page_path text not null,
  author_id uuid references public.users (id) on delete set null,
  status text not null default 'live'
    check (status in ('live', 'replaced', 'undone', 'out_of_date')),
  -- the change this one replaced, put back live if this one is undone
  supersedes uuid references public.site_word_overrides (id) on delete set null,
  ended_at timestamptz,
  ended_by uuid references public.users (id) on delete set null
);

create unique index if not exists site_word_overrides_one_live_idx
  on public.site_word_overrides (section, label, item, part)
  where status = 'live';
create index if not exists site_word_overrides_status_idx
  on public.site_word_overrides (status, created_at);

create table if not exists public.site_word_settings (
  key text primary key check (key in ('who_can_put_live')),
  value text not null check (value in ('admin', 'helpers')),
  updated_by uuid references public.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.site_word_settings_log (
  id uuid primary key default gen_random_uuid(),
  changed_at timestamptz not null default now(),
  key text not null check (key in ('who_can_put_live')),
  value text not null check (value in ('admin', 'helpers')),
  changed_by uuid references public.users (id) on delete set null
);

create index if not exists site_word_settings_log_key_idx
  on public.site_word_settings_log (key, changed_at);

alter table public.site_word_overrides enable row level security;
alter table public.site_word_settings enable row level security;
alter table public.site_word_settings_log enable row level security;
revoke all on public.site_word_overrides from anon, authenticated;
revoke all on public.site_word_settings from anon, authenticated;
revoke all on public.site_word_settings_log from anon, authenticated;

-- Put one change live, in one transaction: the slot's live change (if any) becomes 'replaced'.
create or replace function public.put_site_words_live(
  p_section integer,
  p_label text,
  p_item integer,
  p_part integer,
  p_new_text text,
  p_replaced_text text,
  p_code_text text,
  p_note_id uuid,
  p_page_path text,
  p_author uuid
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  prev uuid;
  made uuid;
begin
  select id into prev from public.site_word_overrides
    where section = p_section and label = p_label and item = p_item and part = p_part
      and status = 'live'
    for update;
  if prev is not null then
    update public.site_word_overrides
      set status = 'replaced', ended_at = now(), ended_by = p_author
      where id = prev;
  end if;
  insert into public.site_word_overrides
    (section, label, item, part, new_text, replaced_text, code_text, note_id, page_path, author_id,
     supersedes)
    values (p_section, p_label, p_item, p_part, p_new_text, p_replaced_text, p_code_text, p_note_id,
     p_page_path, p_author, prev)
    returning id into made;
  return made;
end;
$$;

-- Undo a live change, in one transaction: the change it replaced (if still 'replaced') goes back live.
-- Returns 'ok', or 'not_live' when the change isn't live (already undone, replaced or out of date).
create or replace function public.undo_site_words(p_id uuid, p_by uuid) returns text
language plpgsql
set search_path = public
as $$
declare
  sup uuid;
begin
  update public.site_word_overrides
    set status = 'undone', ended_at = now(), ended_by = p_by
    where id = p_id and status = 'live'
    returning supersedes into sup;
  if not found then
    return 'not_live';
  end if;
  if sup is not null then
    update public.site_word_overrides
      set status = 'live', ended_at = null, ended_by = null
      where id = sup and status = 'replaced';
  end if;
  return 'ok';
end;
$$;

-- Take every change one person has live off the site, in one transaction (removing a helper, "Take
-- them off"): undo their newest live change, which puts back what it replaced, and repeat until they
-- have nothing live. What it puts back may be their own earlier words (undone in turn) or someone
-- else's (kept). A visitor sees the words before or after, never half. Returns how many were undone.
create or replace function public.take_off_author_words(p_author uuid, p_by uuid) returns integer
language plpgsql
set search_path = public
as $$
declare
  next_id uuid;
  undone integer := 0;
begin
  -- every slot this person ever changed, locked for the whole step
  perform 1 from public.site_word_overrides o
    where (o.section, o.label, o.item, o.part) in (
      select section, label, item, part from public.site_word_overrides where author_id = p_author)
    for update;
  loop
    select id into next_id from public.site_word_overrides
      where author_id = p_author and status = 'live'
      order by created_at desc, id desc
      limit 1;
    exit when next_id is null;
    perform public.undo_site_words(next_id, p_by);
    undone := undone + 1;
    exit when undone >= 10000;
  end loop;
  return undone;
end;
$$;

revoke all on function public.put_site_words_live(integer, text, integer, integer, text, text, text, uuid, text, uuid)
  from public, anon, authenticated;
revoke all on function public.undo_site_words(uuid, uuid) from public, anon, authenticated;
grant execute on function public.put_site_words_live(integer, text, integer, integer, text, text, text, uuid, text, uuid)
  to service_role;
grant execute on function public.undo_site_words(uuid, uuid) to service_role;
revoke all on function public.take_off_author_words(uuid, uuid) from public, anon, authenticated;
grant execute on function public.take_off_author_words(uuid, uuid) to service_role;

comment on table public.site_word_overrides is
  'Live words: word changes put live from the Page Studio, laid over src/lib/marketing/site-copy.ts. History kept. Rules in src/lib/live-words/.';
comment on table public.site_word_settings is
  'Live words: who can put words live (admin only, or helpers too).';
