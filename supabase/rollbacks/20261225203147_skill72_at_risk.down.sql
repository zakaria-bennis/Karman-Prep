-- Takes the mark away again. No level changes: a skill at risk simply reads as its level.
alter table public.student_skill72_levels drop column if exists at_risk;
