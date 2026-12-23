-- Undoes 20261223140000_booking_work_on.sql. What families asked for on booked sessions is lost.
alter table public.bookings
  drop constraint if exists bookings_work_on_short,
  drop constraint if exists bookings_note_short,
  drop column if exists work_on,
  drop column if exists note;
