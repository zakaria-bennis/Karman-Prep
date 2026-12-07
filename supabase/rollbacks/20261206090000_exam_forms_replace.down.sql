-- Rollback of 20261206090000_exam_forms_replace.sql. Nothing in the app calls it; only
-- scripts/exams/build-forms.ts --write and restore-forms.ts --write do. Dropping it changes no data.

drop function if exists public.exam_forms_replace(jsonb, jsonb, uuid[]);

notify pgrst, 'reload schema';
