-- The unread marks of a class chat also count a message that was held for review and let through after the chat was
-- read: until now it was counted by when it was written, so it never showed as new. Looked for up to 14 days back,
-- which keeps the count to the newest part of the chat (index chat_messages_channel_created_idx).
-- The same name, arguments and answer as in 20270101030000_chat_news.sql: the code that is live goes on working.
-- To undo: run that file's "create or replace function public.chat_class_unread" again.
create or replace function public.chat_class_unread(p_user uuid, p_channels uuid[])
returns table (channel_id uuid, chat bigint, announcements bigint)
language sql stable security invoker set search_path = '' as $$
  select c.id,
    count(m.id) filter (where m.message_type <> 'announcement'
      and greatest(m.created_at, m.human_reviewed_at) > since.chat),
    count(m.id) filter (where m.message_type = 'announcement'
      and greatest(m.created_at, m.human_reviewed_at) > since.news)
  from unnest(p_channels) c(id)
  cross join lateral (
    select coalesce(max(r.read_at) filter (where r.scope = 'chat'), now() - interval '7 days') as chat,
      coalesce(max(r.read_at) filter (where r.scope = 'announcements'), now() - interval '7 days') as news
    from public.chat_channel_reads r where r.user_id = p_user and r.channel_id = c.id
  ) since
  left join public.chat_messages m on m.channel_id = c.id and m.moderation_status = 'approved'
    and m.sender_id <> p_user and m.created_at > least(since.chat, since.news) - interval '14 days'
  group by c.id;
$$;
revoke all on function public.chat_class_unread(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.chat_class_unread(uuid, uuid[]) to service_role;
