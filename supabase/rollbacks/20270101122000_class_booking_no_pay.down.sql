-- Undo 20270101122000_class_booking_no_pay.sql. Nothing is lost; only the code then refuses pay for a class booking.
set lock_timeout = '5s';
drop trigger if exists sessions_no_class_booking_pay on public.sessions;
drop function if exists public.refuse_class_booking_pay();
reset lock_timeout;
