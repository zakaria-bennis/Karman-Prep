-- Undoes 20261231190000_student_invite_label.sql. The requests stay; only the names parents gave them go.
alter table public.student_invites drop column if exists student_label;
