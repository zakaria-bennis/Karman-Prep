-- My SAT with several dates (part D-5). student_test_dates (20261209120000) now holds every date a
-- student chose, and the app reads it on My SAT; users.sat_test_date stays "the next date", kept in step
-- by the server (src/lib/student/sat-dates.ts).
--
-- Before anything reads the table, it is brought in line with the one saved date, since until now every
-- account held exactly one:
-- 1. a live row whose date is not the account's saved date (an old date, or one left when the date was
--    cleared) is marked removed. Marked only, never deleted: the row stays as history;
-- 2. every saved date that has no live row gets one (D-1's copy, for dates saved since).
-- Changes no column, table or policy, and writes no plan or package row: no SAT date, passed or
-- moved, ever ends Private hours (founder, 2026-12-17; src/lib/plans/resolve.ts).
--
-- SAFE ONLY BEFORE THE NEW CODE IS LIVE. Step 1 assumes every account holds one date. Merging applies
-- this before the code that lets a student hold several dates is deployed, so none exist yet. Run again
-- after that deploy, step 1 would mark removed every extra date students chose on My SAT. Never re-run
-- it then. The Worker live today (main 1d9eb7a4d) already writes the table on every save and never
-- reads it, so it behaves the same with or without this.

update public.student_test_dates t
set removed_at = now(),
    removed_by = null
from public.users u
where t.user_id = u.id
  and t.removed_at is null
  and t.test_date is distinct from u.sat_test_date;

insert into public.student_test_dates (user_id, test_date, source, added_at)
select u.id, u.sat_test_date, 'legacy', now()
from public.users u
where u.sat_test_date is not null
  and not exists (
    select 1
    from public.student_test_dates t
    where t.user_id = u.id
      and t.test_date = u.sat_test_date
      and t.removed_at is null
  )
on conflict do nothing;
