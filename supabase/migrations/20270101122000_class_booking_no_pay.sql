-- A Cohort class can also be on each student's calendar as their own booking (POST /api/sessions/push). Such a booking
-- never makes pay: a class is paid once, by its attendance (src/lib/tutor-pay/classes.ts), not once a student. The code
-- refuses it (status-server.ts, missed.ts); this is the database's own no.
-- Safe beside the code that is live before the next deploy: a Private session's pay is made as before.
-- Rollback: supabase/rollbacks/20270101122000_class_booking_no_pay.down.sql
set lock_timeout = '5s';

create or replace function public.refuse_class_booking_pay()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.bookings b
    where b.session_id = new.id and (b.cohort_id is not null or b.plan_tier::text in ('small_group', 'group'))
  ) then
    raise exception 'a class booking makes no pay';
  end if;
  return new;
end;
$$;
revoke all on function public.refuse_class_booking_pay() from public, anon, authenticated;

drop trigger if exists sessions_no_class_booking_pay on public.sessions;
create trigger sessions_no_class_booking_pay
  before update of payout_status on public.sessions
  for each row
  when (new.cohort_id is null and old.payout_status = 'not_eligible' and new.payout_status <> 'not_eligible')
  execute function public.refuse_class_booking_pay();

reset lock_timeout;
