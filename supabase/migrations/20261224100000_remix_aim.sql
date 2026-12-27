-- What a remix was written for (founder, 2026-12-24; src/lib/remix/aim.ts).
--
-- slip: the mistake it sets again, by which the next student with the same mistake is given it: the wrong
-- choice's letter, a wrong number the explanation names ("=12"), or a kind of slip ("sign"). Null for the
-- ones written before this, and where no mistake can be named. level: a step simpler (-1), the same (0) or
-- a step harder (1) than the question it came from.
--
-- Additive: the app live before the next deploy neither reads nor writes them, and its rows get 0.
-- Rollback: supabase/rollbacks/20261224100000_remix_aim.down.sql
alter table public.question_remixes
  add column if not exists slip text
    constraint question_remixes_slip_short check (slip is null or char_length(slip) <= 24),
  add column if not exists level smallint not null default 0
    constraint question_remixes_level_near check (level between -1 and 1);
