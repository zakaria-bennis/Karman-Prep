-- Undoes 20270102010000_messages_to_recheck.sql. No message changes.

DROP INDEX IF EXISTS public.idx_chat_messages_to_recheck;
DROP INDEX IF EXISTS public.idx_direct_messages_to_recheck;
