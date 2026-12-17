-- Tutor portal (2026-11-30): who came to each live class.
-- A cohort's live classes are rows in `sessions`; a student in a class has no booking of their own, so
-- `attendance_logs` (keyed by booking) cannot hold class attendance. The tutor marks each student
-- present or absent on the class's page. The guarantee asks a cohort student to attend
-- GUARANTEE.minClassesAttended of the program's classes, so the portal counts absences from here.
-- Additive and safe to run twice.

create table if not exists public.class_attendance (
  session_id      uuid        not null references public.sessions (id) on delete cascade,
  student_user_id uuid        not null references public.users (id) on delete cascade,
  present         boolean     not null,
  marked_by       uuid        references public.users (id) on delete set null,
  marked_at       timestamptz not null default now(),
  primary key (session_id, student_user_id)
);

create index if not exists class_attendance_student_idx
  on public.class_attendance (student_user_id);

alter table public.class_attendance enable row level security;
-- No policies: only the server (service role) reads and writes it, after checking the tutor teaches
-- that class.
