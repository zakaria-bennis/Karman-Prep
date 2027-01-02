-- Undoes 20270101050100. The files themselves stay in private storage, under tutor-applications/: delete that folder too.
drop function if exists public.tutor_application_part(uuid, integer, text, integer);
drop table if exists public.tutor_application_files;
