-- Rollback for 20261217060000_integrity_dismissals.sql: the "Not an issue" dismissals go with it,
-- so a dismissed card would show again once the switch is on.
DROP TABLE IF EXISTS public.integrity_dismissals;
DROP FUNCTION IF EXISTS public.integrity_dismissals_keep();
