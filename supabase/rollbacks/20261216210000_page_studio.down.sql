-- Rollback for 20261216210000_page_studio.sql. Roll back 20261217120000_site_word_overrides.sql
-- first (supabase/rollbacks/20261217120000_site_word_overrides.down.sql). Drops Page Studio: the
-- founder's notes, the questions on them, his page verdicts and every helper invite are lost, and
-- every helper loses the studio at once. Nothing on the public site changes.
drop function if exists public.page_studio_linked_to_real(uuid);
drop table if exists public.page_review_messages;
drop table if exists public.page_review_marks;
drop table if exists public.page_studio_helpers;
drop table if exists public.page_review_notes;
