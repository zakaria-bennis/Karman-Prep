-- Undoes 20261230190000_cohort_full_opens.sql. Put the earlier code back first: the code that came with it
-- reads this column. A seat paid in full on these terms then opens at once.
alter table public.cohort_deposits drop column if exists full_month_before;
