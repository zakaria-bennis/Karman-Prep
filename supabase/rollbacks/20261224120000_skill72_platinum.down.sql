-- Undo 20261224120000_skill72_platinum.sql. Deploy the older code first: it never writes a 4. Platinum becomes Gold.
update public.student_skill72_levels set level = 3 where level = 4;
alter table public.student_skill72_levels
  drop constraint if exists student_skill72_levels_level_check;
alter table public.student_skill72_levels
  add constraint student_skill72_levels_level_check check (level between 0 and 3);
