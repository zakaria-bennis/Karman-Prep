-- Who a parent's request is for, in the parent's own word ("Maya"): their list says it, and once that student
-- accepts, the parent's other open requests under the same name close by themselves (founder, 2026-12-31). It proves
-- nothing, is never shown to whoever opens the link, and is emptied when the request is accepted or canceled. Null on
-- requests from before.
alter table public.student_invites
  add column if not exists student_label text
  check (student_label is null or char_length(student_label) between 1 and 40);
