-- Undoes 20261230170000_school_fresh_free.sql. The site counts every question again for a student whose
-- school's time ended, so most of them have none of Free's 50 left.

DROP FUNCTION IF EXISTS public.free_questions_from(text);
DROP INDEX IF EXISTS public.plan_grants_one_fresh_free;
ALTER TABLE public.plan_grants DROP COLUMN IF EXISTS fresh_free_at;
