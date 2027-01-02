-- Undo 20270101030000_chat_news.sql. Publish the code from before it first.
drop trigger if exists chat_messages_news on public.chat_messages;
drop trigger if exists chat_messages_news_update on public.chat_messages;
drop trigger if exists direct_messages_news on public.direct_messages;
drop trigger if exists direct_messages_news_update on public.direct_messages;
drop trigger if exists chat_reactions_news on public.chat_reactions;
drop trigger if exists chat_reactions_news_update on public.chat_reactions;
drop trigger if exists chat_reactions_news_delete on public.chat_reactions;
drop trigger if exists chat_standing_news on public.chat_standing;
drop trigger if exists chat_standing_news_update on public.chat_standing;
drop function if exists public.chat_note_change();
drop function if exists public.chat_class_unread(uuid, uuid[]);
drop function if exists public.chat_threads(uuid);
drop function if exists public.chat_beat(uuid, text, text, uuid);
drop function if exists public.chat_changed(text[]);
drop index if exists public.dm_sender_idx;
drop table if exists public.chat_changes;
