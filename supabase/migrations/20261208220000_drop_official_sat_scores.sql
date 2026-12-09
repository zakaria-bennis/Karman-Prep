-- official_sat_scores was never written to by the app (no caller of its writer), and nothing reads it
-- now: the guarantee's start comes from the placement exam or a score report
-- (src/lib/guarantee/official-start.ts). The founder asked to delete it (2026-12-08). Live held 0 rows
-- when this was written.
DROP TABLE IF EXISTS public.official_sat_scores;
