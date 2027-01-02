// How the tables of the in-memory database (memory-supabase.ts) are joined, as the real ones are.

/** One embed in a select ("answer_choices(*)", "quiz_runs!inner(student_id)"): how it joins. */
export type Join = { table: string; many: boolean; local: string; remote: string };
/** What is kept under an account's own id, by the column that holds it. */
const OF_USER: Record<string, string> = {
  session_reminder_stops: "user_id",
  diagnostic_results: "user_id",
  lesson_progress: "user_id",
  study_plan_days: "user_id",
  cohort_members: "user_id",
  student_notes: "student_user_id",
  tutor_own_sessions: "student_user_id",
  tutor_assignments: "student_user_id",
  tutor_homework: "student_user_id",
  school_seats: "student_user_id",
  parent_student_links: "student_user_id",
};
const oneOf = (table: string, local: string): Join => ({ table, many: false, local, remote: "id" });
export const EMBEDS: Record<string, Join> = {
  ...Object.fromEntries(
    Object.entries(OF_USER).map(([table, remote]) => [
      `users.${table}`,
      { table, many: true, local: "id", remote },
    ])
  ),
  "chat_messages.chat_channels": oneOf("chat_channels", "channel_id"),
  "users.student_settings": {
    table: "student_settings",
    many: false,
    local: "id",
    remote: "user_id",
  },
  "cohort_members.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "tutor_homework.users": { table: "users", many: false, local: "student_user_id", remote: "id" },
  "tutor_assignments.users": oneOf("users", "student_user_id"),
  "parent_student_links.users": oneOf("users", "parent_user_id"),
  "parent_session_notes.users": oneOf("users", "tutor_user_id"),
  "bookings.student": { table: "users", many: false, local: "student_id", remote: "id" },
  "bookings.users": { table: "users", many: false, local: "tutor_id", remote: "id" },
  "bookings.sessions": { table: "sessions", many: false, local: "session_id", remote: "id" },
  "sessions.cohorts": { table: "cohorts", many: false, local: "cohort_id", remote: "id" },
  "sessions.live_events": oneOf("live_events", "workshop_id"),
  "class_attendance.sessions": oneOf("sessions", "session_id"),
  "sessions.users": { table: "users", many: false, local: "tutor_id", remote: "id" },
  "payout_requests.users": oneOf("users", "tutor_user_id"),
  "calendar_feed_tokens.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "chat_channels.cohorts": { table: "cohorts", many: false, local: "cohort_id", remote: "id" },
  "cohort_members.cohorts": { table: "cohorts", many: false, local: "cohort_id", remote: "id" },
  "users.study_plans": { table: "study_plans", many: false, local: "id", remote: "user_id" },
  "school_assignments.school_classes": oneOf("school_classes", "class_id"),
  "school_seats.school_classes": oneOf("school_classes", "class_id"),
  "school_seats.schools": oneOf("schools", "school_id"),
  "school_classes.users": oneOf("users", "teacher_user_id"),
  "school_classes.schools": oneOf("schools", "school_id"),
  "tutor_affiliate_redemptions.tutor_affiliates": oneOf("tutor_affiliates", "affiliate_id"),
  "guarantee_claims.score_reports": oneOf("score_reports", "final_report_id"),
  "pro_guarantees.pro_guarantee_claims": {
    table: "pro_guarantee_claims",
    many: true,
    local: "id",
    remote: "guarantee_id",
  },
  "quiz_questions.answer_choices": {
    table: "answer_choices",
    many: true,
    local: "id",
    remote: "question_id",
  },
  "quiz_run_responses.quiz_runs": {
    table: "quiz_runs",
    many: false,
    local: "run_id",
    remote: "id",
  },
  "catalog_practice_responses.quiz_questions": {
    table: "quiz_questions",
    many: false,
    local: "question_id",
    remote: "id",
  },
  "quiz_run_responses.quiz_questions": {
    table: "quiz_questions",
    many: false,
    local: "question_id",
    remote: "id",
  },
  "exam_sittings.exam_responses": {
    table: "exam_responses",
    many: true,
    local: "id",
    remote: "sitting_id",
  },
  "exam_responses.exam_sittings": {
    table: "exam_sittings",
    many: false,
    local: "sitting_id",
    remote: "id",
  },
  "catalog_practice_responses.catalog_practice_sessions": {
    table: "catalog_practice_sessions",
    many: false,
    local: "session_id",
    remote: "id",
  },
  "question_responses.quiz_attempts": {
    table: "quiz_attempts",
    many: false,
    local: "attempt_id",
    remote: "id",
  },
  "integrity_results.integrity_dismissals": {
    table: "integrity_dismissals",
    many: true,
    local: "student_id",
    remote: "student_id",
  },
  "quiz_questions.question_skills72": {
    table: "question_skills72",
    many: false,
    local: "id",
    remote: "question_id",
  },
  "daily_challenge_answers.quiz_questions": {
    table: "quiz_questions",
    many: false,
    local: "question_id",
    remote: "id",
  },
  "exam_responses.quiz_questions": {
    table: "quiz_questions",
    many: false,
    local: "question_id",
    remote: "id",
  },
  "quiz_runs.quiz_run_responses": {
    table: "quiz_run_responses",
    many: true,
    local: "id",
    remote: "run_id",
  },
  "quiz_runs.quiz_run_picks": {
    table: "quiz_run_picks",
    many: true,
    local: "id",
    remote: "run_id",
  },
  "catalog_practice_sessions.catalog_practice_responses": {
    table: "catalog_practice_responses",
    many: true,
    local: "id",
    remote: "session_id",
  },
  "question_remix_tries.question_remixes": {
    table: "question_remixes",
    many: false,
    local: "remix_id",
    remote: "id",
  },
  "student_settings.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "lesson_progress.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "study_plan_days.users": { table: "users", many: false, local: "user_id", remote: "id" },
  "integrity_dismissals.users": {
    table: "users",
    many: false,
    local: "dismissed_by",
    remote: "id",
  },
};

/** Answers know their student: the database copies it from the quiz or exam each answer is in (migration
 *  20261223170000), so a test's rows need not say it. */
export const OWNER: Record<string, string> = {
  quiz_run_responses: "quiz_runs",
  exam_responses: "exam_sittings",
  catalog_practice_responses: "catalog_practice_sessions",
  question_responses: "quiz_attempts",
};
