-- Rollback of 20261209120000_student_test_dates.sql. Nothing reads the table, and the app keeps
-- users.sat_test_date, so this can run before or after the app change is reverted (save-sat-date.ts logs
-- a failed write to the table and never fails the save).
drop table if exists public.student_test_dates;
