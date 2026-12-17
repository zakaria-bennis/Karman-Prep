-- Rollback of 20261204010000_catalog_pool_rows.sql. Safe with the code before or after it: the server
-- reads the old way when public.catalog_pool_rows cannot be found (src/lib/supabase/queries/
-- catalog-pool-rows.ts), so starts only get slower again. Nothing was written, so nothing is restored.
drop function if exists public.catalog_pool_rows(
  jsonb, jsonb, uuid[], integer, integer, boolean, integer, uuid, integer, boolean, text
);
drop function if exists public.catalog_admission_evidence(jsonb);

drop index if exists public.question_skills72_skill_question_idx;
drop index if exists public.quiz_questions_practice_gate_idx;

notify pgrst, 'reload schema';
