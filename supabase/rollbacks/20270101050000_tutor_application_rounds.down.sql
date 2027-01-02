-- Undoes 20270101050000. What was filled in on the new form beyond name, email and phone is lost. Run the files' own
-- rollback (20270101050100) first.
update public.tutor_applications set status = 'call' where status = 'exam';
alter table public.tutor_applications drop constraint if exists tutor_applications_status_check;
alter table public.tutor_applications add constraint tutor_applications_status_check
  check (status in ('started', 'new', 'call', 'accepted', 'declined'));
drop index if exists public.tutor_applications_owner_idx;
drop index if exists public.tutor_applications_guest_idx;
drop index if exists public.tutor_applications_link_idx;
alter table public.tutor_applications
  drop column if exists first_name, drop column if exists last_name, drop column if exists adult,
  drop column if exists country, drop column if exists state, drop column if exists zone,
  drop column if exists allowed, drop column if exists visa, drop column if exists hours,
  drop column if exists times, drop column if exists starts, drop column if exists setup,
  drop column if exists heard, drop column if exists step, drop column if exists rev,
  drop column if exists owner_hash, drop column if exists guest_hash, drop column if exists link_hash,
  drop column if exists link_until, drop column if exists call_times, drop column if exists call_join,
  drop column if exists call_at, drop column if exists call_held_at, drop column if exists call_card_at,
  drop column if exists interview_why, drop column if exists interview_student,
  drop column if exists through_at, drop column if exists exam_times, drop column if exists exam_join,
  drop column if exists exam_at, drop column if exists exam_held_at, drop column if exists exam_card_at,
  drop column if exists exam_score, drop column if exists decide_by, drop column if exists files_gone_at;
