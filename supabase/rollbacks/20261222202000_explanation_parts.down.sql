-- Undo 20261222202000_explanation_parts.sql. Drops only the column it added (and its check).
alter table public.quiz_questions
  drop column if exists explanation_parts;
-- after this, also: delete from supabase_migrations.schema_migrations where version = '20261222202000';
