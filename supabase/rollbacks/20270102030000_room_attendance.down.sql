-- Undo 20270102030000_room_attendance.sql. Publish the code from before it first. What was decided stays: who came is in
-- class_attendance, and that it was held in sessions.held_at and workshop_held. Zoom's own record of the rooms is lost,
-- and so is what still waits on an admin: look at Today before this.
set lock_timeout = '5s';
drop table if exists public.room_outcomes;
drop table if exists public.room_visits;
comment on column public.sessions.held_at is
  'When somebody said this class was held: its attendance, or the tutor of a class with nobody in it. Set once.';
reset lock_timeout;
