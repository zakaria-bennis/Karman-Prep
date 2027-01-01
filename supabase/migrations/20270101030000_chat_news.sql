-- Live chat for a crowd (wave 1, load).
--
-- Every open chat page read all its chats again every five seconds, and noted "I am here" every three, each
-- with many short reads, whether anything had been written or not. Now each place where something can be
-- written has a number that goes up when something in it changes, and a page asks one small question every three
-- seconds: chat_beat notes that the person is here, says who is typing, and gives those numbers. Only when they
-- changed does the page read its chats.
--
-- chat_threads gives the list of a person's private chats, one row for each person, however many messages there
-- are (the page took them from the newest 500 messages, and a busy tutor lost whole chats).
--
-- The code from before uses none of this and works on. Undo: supabase/rollbacks/20270101030000_chat_news.down.sql.

create table if not exists public.chat_changes (
  -- 'channel:<chat_channels.id>' or 'user:<users.id>' (that person's private chats and standing)
  place text primary key,
  version bigint not null default 1
);
alter table public.chat_changes enable row level security;
revoke all on table public.chat_changes from public, anon, authenticated;
grant select, insert, update, delete on table public.chat_changes to service_role;

-- a private chat's list is read from both sides
create index if not exists dm_sender_idx on public.direct_messages (sender_id, created_at desc);

-- always in the same order, so two writes at once never wait for each other in a circle
create or replace function public.chat_changed(p_places text[]) returns void
language sql security definer set search_path = '' as $$
  insert into public.chat_changes as c (place)
  select distinct p from unnest(p_places) p where p is not null order by p
  on conflict (place) do update set version = c.version + 1;
$$;
revoke all on function public.chat_changed(text[]) from public, anon, authenticated;
grant execute on function public.chat_changed(text[]) to service_role;

create or replace function public.chat_note_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'chat_messages' then
    if tg_op = 'INSERT' then
      perform public.chat_changed(array(select 'channel:' || n.channel_id from new_rows n));
    else
      -- the copy in Slack getting its number is nothing a reader sees
      perform public.chat_changed(array(
        select 'channel:' || n.channel_id from new_rows n join old_rows o using (id)
        where (n.content, n.moderation_status, n.is_pinned, n.is_highlighted, n.rejection_message, n.media_urls)
          is distinct from (o.content, o.moderation_status, o.is_pinned, o.is_highlighted, o.rejection_message, o.media_urls)));
    end if;
  elsif tg_table_name = 'direct_messages' then
    if tg_op = 'INSERT' then
      perform public.chat_changed(array(
        select 'user:' || u from new_rows n, unnest(array[n.sender_id, n.recipient_id]) u));
    else
      perform public.chat_changed(array(
        select 'user:' || u from new_rows n join old_rows o using (id), unnest(array[n.sender_id, n.recipient_id]) u
        where (n.content, n.moderation_status, n.read_at, n.rejection_message, n.media_urls)
          is distinct from (o.content, o.moderation_status, o.read_at, o.rejection_message, o.media_urls)));
    end if;
  elsif tg_table_name = 'chat_reactions' then
    perform public.chat_changed(array(
      select 'channel:' || m.channel_id from changed r join public.chat_messages m on m.id = r.message_id
      where r.message_kind = 'channel'
      union all
      select 'user:' || u from changed r join public.direct_messages m on m.id = r.message_id,
        unnest(array[m.sender_id, m.recipient_id]) u
      where r.message_kind = 'dm'));
  else -- chat_standing: a pause begins or ends
    perform public.chat_changed(array(select 'user:' || s.user_id from changed s));
  end if;
  return null;
end $$;
revoke all on function public.chat_note_change() from public, anon, authenticated;

drop trigger if exists chat_messages_news on public.chat_messages;
create trigger chat_messages_news after insert on public.chat_messages
  referencing new table as new_rows for each statement execute function public.chat_note_change();
drop trigger if exists chat_messages_news_update on public.chat_messages;
create trigger chat_messages_news_update after update on public.chat_messages
  referencing new table as new_rows old table as old_rows for each statement execute function public.chat_note_change();
drop trigger if exists direct_messages_news on public.direct_messages;
create trigger direct_messages_news after insert on public.direct_messages
  referencing new table as new_rows for each statement execute function public.chat_note_change();
drop trigger if exists direct_messages_news_update on public.direct_messages;
create trigger direct_messages_news_update after update on public.direct_messages
  referencing new table as new_rows old table as old_rows for each statement execute function public.chat_note_change();
drop trigger if exists chat_reactions_news on public.chat_reactions;
create trigger chat_reactions_news after insert on public.chat_reactions
  referencing new table as changed for each statement execute function public.chat_note_change();
drop trigger if exists chat_reactions_news_update on public.chat_reactions;
create trigger chat_reactions_news_update after update on public.chat_reactions
  referencing new table as changed for each statement execute function public.chat_note_change();
drop trigger if exists chat_reactions_news_delete on public.chat_reactions;
create trigger chat_reactions_news_delete after delete on public.chat_reactions
  referencing old table as changed for each statement execute function public.chat_note_change();
drop trigger if exists chat_standing_news on public.chat_standing;
create trigger chat_standing_news after insert on public.chat_standing
  referencing new table as changed for each statement execute function public.chat_note_change();
drop trigger if exists chat_standing_news_update on public.chat_standing;
create trigger chat_standing_news_update after update on public.chat_standing
  referencing new table as changed for each statement execute function public.chat_note_change();

-- What an open page asks every few seconds. p_watch: the place to say who is typing in, already checked by the
-- caller; p_only: in a private chat, the one person who counts.
create or replace function public.chat_beat(p_user uuid, p_typing text, p_watch text, p_only uuid)
returns jsonb
language sql volatile security invoker set search_path = '' as $$
  -- a person who is only reading is noted twice a minute: they count as here for a minute and a half
  insert into public.chat_presence as p (user_id, seen_at, typing_in, typing_at)
  values (p_user, now(), p_typing, case when p_typing is not null then now() end)
  on conflict (user_id) do update
    set seen_at = excluded.seen_at, typing_in = excluded.typing_in, typing_at = excluded.typing_at
    where excluded.typing_in is not null or p.typing_in is not null or p.seen_at < now() - interval '30 seconds';

  select jsonb_build_object(
    'typing', (
      select coalesce(jsonb_agg(jsonb_build_object('clerk_id', u.clerk_id, 'first_name', u.first_name,
                                                   'last_name', u.last_name, 'role', u.role)), '[]')
      from public.chat_presence p join public.users u on u.id = p.user_id
      where p_watch is not null and p.typing_in = p_watch and p.typing_at > now() - interval '7 seconds'
        and p.user_id <> p_user and (p_only is null or p.user_id = p_only) and u.clerk_id is not null),
    'news', (
      select coalesce(string_agg(c.place || '=' || c.version, ',' order by c.place), '')
      from public.chat_changes c
      where c.place = 'user:' || p_user
         or c.place in (
           select 'channel:' || ch.id from public.chat_channels ch
           where ch.cohort_id in (
             select m.cohort_id from public.cohort_members m where m.user_id = p_user and m.left_at is null
             union all
             select k.id from public.cohorts k where k.tutor_user_id = p_user and k.archived_at is null))));
$$;
revoke all on function public.chat_beat(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.chat_beat(uuid, text, text, uuid) to service_role;

-- A person's private chats, one row for each other person: the newest message they may know of, and how many are
-- unread. The rules are those of src/lib/chat/extras.ts (chatsKept, reviewedBy) and shared.ts (mayKnowOf).
drop function if exists public.chat_threads(uuid);
create function public.chat_threads(p_user uuid)
returns table (other_id uuid, clerk_id text, first_name text, last_name text, role text, content text,
  has_photo boolean, from_me boolean, moderation_status text, created_at timestamptz, unread bigint,
  from_assistant boolean)
language sql stable security invoker set search_path = '' as $$
  with me as (select u.role in ('tutor', 'admin') as staff, u.role from public.users u where u.id = p_user),
  mine as (
    select m.sender_id, m.recipient_id as other_id, m.cohort_id, m.content, m.media_urls, m.moderation_status,
           m.created_at, m.read_at, m.id, m.from_assistant
      from public.direct_messages m where m.sender_id = p_user and m.moderation_status <> 'rejected'
    union all
    select m.sender_id, m.sender_id, m.cohort_id, m.content, m.media_urls, m.moderation_status, m.created_at,
           m.read_at, m.id, m.from_assistant
      from public.direct_messages m
     where m.recipient_id = p_user and m.sender_id <> p_user and m.moderation_status <> 'rejected'
  ),
  known as (
    select x.* from mine x, me
    where (me.staff
           or case when x.cohort_id is not null
                then exists (select 1 from public.cohort_members c where c.user_id = p_user and c.cohort_id = x.cohort_id)
                else not exists (select 1 from public.tutor_assignments a
                                  where a.tutor_user_id = p_user and a.student_user_id = x.other_id) end)
      -- held for review: for its writer and its reviewer only
      and (x.moderation_status <> 'flagged' or x.sender_id = p_user or me.role = 'admin'
           or (me.role = 'tutor' and (
             exists (select 1 from public.tutor_assignments a where a.tutor_user_id = p_user
                       and a.student_user_id = x.other_id and a.ended_at is null)
             or exists (select 1 from public.cohort_members c join public.cohorts k on k.id = c.cohort_id
                         where c.user_id = x.other_id and c.left_at is null and k.tutor_user_id = p_user))))
  ),
  last as (select distinct on (k.other_id) k.* from known k order by k.other_id, k.created_at desc, k.id desc)
  select l.other_id, u.clerk_id, u.first_name, u.last_name, u.role, left(l.content, 400),
         coalesce(cardinality(l.media_urls), 0) > 0, l.sender_id = p_user, l.moderation_status, l.created_at,
         (select count(*) from known k where k.other_id = l.other_id and k.sender_id = l.other_id and k.read_at is null),
         l.from_assistant
    from last l join public.users u on u.id = l.other_id and u.clerk_id is not null
   order by l.created_at desc;
$$;
revoke all on function public.chat_threads(uuid) from public, anon, authenticated;
grant execute on function public.chat_threads(uuid) to service_role;

-- How many class messages from others each class has unread, by kind (extras.ts channelUnread, for all of a
-- person's classes at once): written since, or held for review and let through since, if that took two weeks at
-- most (so only the newest part of a chat is counted). Never read: only the last week counts.
create or replace function public.chat_class_unread(p_user uuid, p_channels uuid[])
returns table (channel_id uuid, chat bigint, announcements bigint)
language sql stable security invoker set search_path = '' as $$
  select c.id, n.chat, n.announcements
    from unnest(p_channels) c(id)
   cross join lateral (
     select coalesce(max(r.read_at) filter (where r.scope = 'chat'), now() - interval '7 days') as chat,
            coalesce(max(r.read_at) filter (where r.scope = 'announcements'), now() - interval '7 days') as announcements
       from public.chat_channel_reads r where r.user_id = p_user and r.channel_id = c.id) seen
   cross join lateral (
     select count(*) filter (where m.message_type <> 'announcement'
                               and greatest(m.created_at, m.human_reviewed_at) > seen.chat) as chat,
            count(*) filter (where m.message_type = 'announcement'
                               and greatest(m.created_at, m.human_reviewed_at) > seen.announcements) as announcements
       from public.chat_messages m
      where m.channel_id = c.id and m.moderation_status = 'approved' and m.sender_id <> p_user
        and m.created_at > least(seen.chat, seen.announcements) - interval '14 days') n;
$$;
revoke all on function public.chat_class_unread(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.chat_class_unread(uuid, uuid[]) to service_role;
