-- Rollback for 20261217120000_site_word_overrides.sql. Drops the live words: every page shows the
-- words written in src/lib/marketing/site-copy.ts again (the read path treats a missing table as
-- "no live words"). The history of changes is lost.
drop function if exists public.take_off_author_words(uuid, uuid);
drop function if exists public.undo_site_words(uuid, uuid);
drop function if exists public.put_site_words_live(integer, text, integer, integer, text, text, text, uuid, text, uuid);
drop table if exists public.site_word_settings_log;
drop table if exists public.site_word_settings;
drop table if exists public.site_word_overrides;
