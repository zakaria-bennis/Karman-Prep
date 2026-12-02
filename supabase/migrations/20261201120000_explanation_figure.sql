-- An explanation can carry its own figure (founder, 2026-12-01: build everything unbuilt).
-- Stored in the question figure's own format: a FigureSpec, or an ordered list of them
-- (src/lib/figures/engine/spec.ts, the same data quiz_questions.figure_spec holds), so the one
-- figure engine draws a question's figure and its explanation's figure alike.
-- Additive only: the column is nullable and nothing existing changes. No row is written here.
-- Safe to run twice: the column and its check are added together, only when the column is missing.
-- Rollback: supabase/rollbacks/20261201120000_explanation_figure.down.sql

alter table public.quiz_questions
  add column if not exists explanation_figure jsonb
    constraint quiz_questions_explanation_figure_shape
    check (explanation_figure is null or jsonb_typeof(explanation_figure) in ('object', 'array'));

comment on column public.quiz_questions.explanation_figure is 'The figure shown with the explanation, as a FigureSpec or an ordered list of them (version figure-spec/1, the format of figure_spec). Null when the explanation is words only.';
