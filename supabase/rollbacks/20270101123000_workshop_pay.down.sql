-- Undo 20270101123000_workshop_pay.sql. Publish the code from before it first, and undo
-- 20270101124000_erase_staff_workshop_pay.sql before this one.
-- Once a workshop has a pay record, nothing is taken away: without these two, putting the migration in again would let
-- the same workshop be paid a second time. The code from before reads neither, so they can stay.
set lock_timeout = '5s';
do $$
begin
  if exists (select 1 from public.sessions where workshop_id is not null) then
    raise notice 'workshops have been paid: workshop_held and sessions.workshop_id stay';
    return;
  end if;
  drop index if exists public.sessions_workshop_paid_once;
  alter table public.sessions drop column if exists workshop_id;
  drop table if exists public.workshop_held;
end $$;
reset lock_timeout;
