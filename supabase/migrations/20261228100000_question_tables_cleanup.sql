-- After a large batch of question edits (2026-12-28) every page that counts or draws questions read
-- slowly: the edited rows' old versions stayed behind, since the default cleanup waits until a fifth of
-- a table has changed (about 8,500 of 42,500 questions). A count of the Library took 9.8 seconds, and 0.09 after
-- a cleanup by hand. These four tables are now cleaned once about 2 in 100 rows have changed.
--
-- Settings only: no row, column or index is touched, and code of any version reads the same. Safe twice.
-- Rollback: supabase/rollbacks/20261228100000_question_tables_cleanup.down.sql
set local lock_timeout = '5s';

alter table public.quiz_questions set (autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_insert_scale_factor = 0.02, autovacuum_analyze_scale_factor = 0.02);
alter table public.answer_key_entries set (autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_insert_scale_factor = 0.02, autovacuum_analyze_scale_factor = 0.02);
alter table public.answer_choices set (autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_insert_scale_factor = 0.02, autovacuum_analyze_scale_factor = 0.02);
alter table public.question_skills72 set (autovacuum_vacuum_scale_factor = 0.02, autovacuum_vacuum_insert_scale_factor = 0.02, autovacuum_analyze_scale_factor = 0.02);
