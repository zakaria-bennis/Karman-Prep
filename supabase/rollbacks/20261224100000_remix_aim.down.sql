-- Undo 20261224100000_remix_aim.sql. Turn QUESTION_REMIX off first: the app reads both columns.
alter table public.question_remixes
  drop column if exists slip,
  drop column if exists level;
