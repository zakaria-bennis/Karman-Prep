-- Rollback for 20261217060000_integrity.sql: the saved results and the "Not an issue" dismissals go
-- with it, so a dismissed card would show again once the switch is on.
DROP TABLE IF EXISTS public.integrity_dismissals;
DROP FUNCTION IF EXISTS public.integrity_dismissals_keep();
DROP TABLE IF EXISTS public.integrity_results;
