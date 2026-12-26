drop function if exists public.note_hint_taken(text, uuid, uuid, integer);
alter table public.quiz_runs drop column if exists hints_taken;
