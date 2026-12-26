-- Undo 20261222208000_live_event_seat.sql. Deploy the code from before it first: the calendar saves a
-- spot through this function.
drop function if exists public.live_event_save_spot(uuid, uuid);
