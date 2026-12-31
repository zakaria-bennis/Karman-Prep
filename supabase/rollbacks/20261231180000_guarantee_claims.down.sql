-- Undoes 20261231180000_guarantee_claims.sql. It deletes every Cohort and Private guarantee claim and what was
-- decided on it: copy the table first if there are any.
drop table if exists public.guarantee_claims;
