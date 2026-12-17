-- Indexes on the foreign keys the new portal tables left without one, so deleting a user, school,
-- class, cohort, session or assignment does not scan these tables (review of 2026-11-29, M4). Keys
-- already led by an index (a primary key or an existing index) are left out.
--
-- And the line the school tables use, for the tables that turned row level security on without it
-- (M5). With no policies they were already closed to the browser; this makes it explicit.

create index if not exists school_invites_invited_by_idx
  on public.school_invites (invited_by_user_id);
create index if not exists school_invites_accepted_user_idx
  on public.school_invites (accepted_user_id);

create index if not exists school_nudges_school_idx on public.school_nudges (school_id);
create index if not exists school_nudges_class_idx on public.school_nudges (class_id);
create index if not exists school_nudges_assignment_idx on public.school_nudges (assignment_id);
create index if not exists school_nudges_sent_by_idx on public.school_nudges (sent_by_user_id);

create index if not exists class_attendance_marked_by_idx on public.class_attendance (marked_by);

create index if not exists tutor_session_plans_student_user_idx
  on public.tutor_session_plans (student_user_id);
create index if not exists tutor_session_plans_cohort_idx on public.tutor_session_plans (cohort_id);

create index if not exists tutor_student_prefs_student_user_idx
  on public.tutor_student_prefs (student_user_id);

create index if not exists session_transcripts_cohort_idx on public.session_transcripts (cohort_id);
create index if not exists session_transcripts_session_idx on public.session_transcripts (session_id);

create index if not exists generated_question_reviews_reviewed_by_idx
  on public.generated_question_reviews (reviewed_by);

revoke all on public.class_attendance from anon, authenticated;
revoke all on public.tutor_session_plans from anon, authenticated;
revoke all on public.tutor_settings from anon, authenticated;
revoke all on public.tutor_student_prefs from anon, authenticated;
revoke all on public.session_transcripts from anon, authenticated;
revoke all on public.generated_question_reviews from anon, authenticated;
