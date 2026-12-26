-- Undo 20261225190000_work_photo_codes.sql. Deploy the older code first. The notes that came from students'
-- work are lost; a code on someone's screen stops working.
drop table if exists public.work_photo_codes;
delete from public.student_notes where source = 'work';
alter table public.student_notes drop constraint if exists student_notes_source_check;
alter table public.student_notes
  add constraint student_notes_source_check check (source in ('ask', 'say-back', 'session', 'class'));
