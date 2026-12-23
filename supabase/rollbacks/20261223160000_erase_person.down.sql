-- Takes back the delete button's function. People already deleted stay deleted.
drop function if exists public.erase_person(uuid, boolean);
alter table public.users drop column if exists erased_at;
