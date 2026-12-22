-- Undo of 20261222209000_public_roles_hold_no_tables.sql: new tables get Supabase's default rights
-- again, and the summary can be refreshed by anyone as before. As with
-- 20261210070000_close_legacy_questions_read.down.sql, the rights on the tables that exist stay
-- revoked: nothing in the app uses them, and granting them all would also open the tables earlier
-- migrations closed. If one table is ever needed, grant that one:
--   GRANT SELECT ON TABLE public.<table> TO anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;

DO $$
BEGIN
  IF to_regprocedure('public.refresh_tutor_earnings_summary()') IS NOT NULL THEN
    GRANT EXECUTE ON FUNCTION public.refresh_tutor_earnings_summary() TO PUBLIC;
  END IF;
END
$$;
