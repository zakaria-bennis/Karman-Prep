-- A tutor can mark a student as away until a day (founder, 2026-12-30): while they are, nothing says they are
-- slipping, on any page or in any email. Per tutor and student, beside the tutor's other choices for them.
--   away_until   the day they are back, on the tutor's calendar. Null: never marked. It is kept once it has
--                passed, so the five quiet days are counted from the day they came back.
--
-- Safe beside the code that is live before the next deploy: one new column it does not read. The new code
-- without it: nobody reads as away, and marking someone says it didn't save.
-- Rollback: supabase/rollbacks/20261230110000_student_away.down.sql
alter table public.tutor_student_prefs add column if not exists away_until date;
comment on column public.tutor_student_prefs.away_until
  is 'The day this student is back. Until then they are never shown as slipping.';
