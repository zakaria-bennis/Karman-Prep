-- "My notes" on a student's page in the tutor portal: one page of the tutor's own words per student,
-- so what they noticed last week is there before the next session. Private to that tutor: the student,
-- the parents and other tutors never see it. Read and written only by the server with the service
-- role (the portal's action checks the tutor teaches the student first), so RLS is on with no
-- policies and the browser's roles hold nothing.
create table if not exists public.tutor_private_notes (
  tutor_user_id uuid not null references public.users(id) on delete cascade,
  student_user_id uuid not null references public.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (tutor_user_id, student_user_id)
);
create index if not exists tutor_private_notes_student_idx
  on public.tutor_private_notes (student_user_id);
alter table public.tutor_private_notes enable row level security;
revoke all on public.tutor_private_notes from anon, authenticated;
