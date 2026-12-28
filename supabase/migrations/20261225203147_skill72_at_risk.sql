-- Warn first (founder, 2026-12-25): the first Daily 10 miss on a Silver, Gold or Platinum skill keeps its level and
-- marks it at risk; the next one takes the level down, and a right answer clears the mark. Kept beside the level.
--
-- Adds one column with a default and changes no row's level. The code live before this names its columns, so it never
-- sees the mark: it reads levels, saves levels and takes one away on the first miss, exactly as it does today. Every
-- row starts not at risk.
alter table public.student_skill72_levels
  add column if not exists at_risk boolean not null default false;
