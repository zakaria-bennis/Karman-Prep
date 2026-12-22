-- The two public roles hold no table rights (security review, 2026-12-22).
--
-- Every read and write in the app is made on the server with the service role. The browser holds only
-- the anon key, and uses it for one thing: Chat's live updates, which listen to chat_messages and
-- direct_messages. Yet Supabase gives anon and authenticated every right on every new table, so the
-- older tables were closed by row level security alone, and a table made without it would be open.
--
-- Now both locks hold: the roles have no rights on any table or view in public, and a new table starts
-- with none. SELECT for anon stays on the two chat tables, because the live updates are refused without
-- it; row level security still gives anon none of their rows. No policy changes.
--
-- Safe beside the code live today: the service role and its own grants are not touched.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['chat_messages', 'direct_messages'] LOOP
    IF to_regclass('public.' || t) IS NOT NULL THEN
      EXECUTE format('GRANT SELECT ON TABLE public.%I TO anon', t);
    END IF;
  END LOOP;

  -- the one function of ours the public roles could still call: the server alone refreshes the summary
  IF to_regprocedure('public.refresh_tutor_earnings_summary()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.refresh_tutor_earnings_summary() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.refresh_tutor_earnings_summary() TO service_role;
  END IF;
END
$$;
