-- Undo 20261201120000_explanation_figure.sql. Drops only the column it added (and its check).
alter table public.quiz_questions
  drop column if exists explanation_figure;
-- after this, also: delete from supabase_migrations.schema_migrations where version = '20261201120000';
