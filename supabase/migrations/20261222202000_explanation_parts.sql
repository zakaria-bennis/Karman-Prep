-- An explanation can carry its parts (founder, 2026-12-22: a layout for each type of question, short
-- to read, with the full step by step under it). The shape is src/lib/explanations/schema.ts:
-- the short answer, the steps, the words and numbers to light up, a few words on each wrong choice,
-- and the lines to type on the calculator. The plain explanation_text stays and is always filled.
-- Additive only: the column is nullable, nothing existing changes and no row is written here. Code
-- that does not know the column is unaffected.
-- Safe to run twice: the column and its check are added together, only when the column is missing.
-- Rollback: supabase/rollbacks/20261222202000_explanation_parts.down.sql

alter table public.quiz_questions
  add column if not exists explanation_parts jsonb
    constraint quiz_questions_explanation_parts_shape
    check (explanation_parts is null or jsonb_typeof(explanation_parts) = 'object');

comment on column public.quiz_questions.explanation_parts is 'The explanation in parts (src/lib/explanations/schema.ts), or null. Null means the screen lays out explanation_text by itself.';
