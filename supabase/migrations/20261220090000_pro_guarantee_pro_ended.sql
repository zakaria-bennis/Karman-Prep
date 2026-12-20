-- Pro guarantee: the day Pro ended after the 90 days (founder, 2026-12-19). The final SAT must be
-- taken while the student is still on Pro, or at most 14 days after Pro ends (offer.ts,
-- PRO_GUARANTEE.satAfterProDays). This column is that day, set once by the server when Pro is found
-- ended after the window; null while Pro runs on.
--
-- One new nullable column, nothing dropped or renamed: code that does not know it (the commit live
-- when this lands) never selects it and is unaffected.
--
-- Rollback: alter table public.pro_guarantees drop column if exists pro_ended_day;

alter table public.pro_guarantees add column if not exists pro_ended_day date;
