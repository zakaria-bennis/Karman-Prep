-- Undoes 20261230140000_student_away.sql. Students marked as away can read as slipping again.
alter table public.tutor_student_prefs drop column if exists away_until;
