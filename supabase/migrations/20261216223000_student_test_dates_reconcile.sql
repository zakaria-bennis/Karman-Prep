-- My SAT with several dates (part D-5). student_test_dates (20261209120000) now holds every date a
-- student chose, and the app reads it on My SAT; users.sat_test_date stays "the next date", kept in step
-- by the server (src/lib/student/sat-dates.ts).
--
-- Before anything reads the table, this repeats D-1's copy for any date saved since: every saved date
-- that has no live row gets one. Additive only (inserts rows, changes no column, table or policy), and it
-- can run twice. The Worker live today (main 1d9eb7a4d) already writes the table on every save and never
-- reads it, so it behaves the same with or without this.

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
