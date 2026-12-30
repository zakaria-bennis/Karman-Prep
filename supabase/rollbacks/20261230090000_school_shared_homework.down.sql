-- Undoes 20261230090000_school_shared_homework.sql. Only once the site no longer reads the column: work that
-- was the same for the whole class goes back to each student having their own questions.

DROP FUNCTION IF EXISTS public.close_school_class(uuid, uuid, uuid);
ALTER TABLE public.school_assignments DROP COLUMN IF EXISTS question_ids;
