-- Drops the old Library count view, replaced by skill72_reachable_counts
-- (20261129210000_skill72_reachable_counts.sql).
--
-- Run this once the code that reads skill72_reachable_counts is deployed: the site on `main` before
-- that deploy still reads skill72_live_counts (src/lib/bank/skills72-read.ts), and without it the
-- Library falls back to its older static counts until the deploy.

drop view if exists public.skill72_live_counts;
