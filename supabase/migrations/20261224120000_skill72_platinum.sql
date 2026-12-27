-- Platinum, the fifth level of a skill (founder, 2026-12-24: "the goal is to level your skills up to platinum").
-- student_skill72_levels.level now runs 0 to 4: Not started, Bronze, Silver, Gold, Platinum.
--
-- Widens one check and changes no row. The code live before this never writes a 4 and reads one as Gold, so
-- the order of merge and deploy does not matter to a student.
alter table public.student_skill72_levels
  drop constraint if exists student_skill72_levels_level_check;
alter table public.student_skill72_levels
  add constraint student_skill72_levels_level_check check (level between 0 and 4);
