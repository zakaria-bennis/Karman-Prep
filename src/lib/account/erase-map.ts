// What happens to each column that names a person when a student or a parent is deleted, for the ones the
// function does not simply delete by (the newest migration that defines erase_person holds those). A test
// reads every migration and fails when a column naming a person is in neither place, so a new table is never
// forgotten. "with X" means the row goes because X does.

/** Emptied or removed by hand in the function. */
export const HANDLED: Record<string, string> = {
  "users.email": "emptied",
  "users.first_name": "emptied",
  "users.last_name": "emptied",
  "users.email_signature": "emptied",
  "users.parent_email_collected": "emptied, and on the student's row when the parent goes",
  "users.parent_phone_collected": "emptied, and on the student's row when the parent goes",
  "users.zelle_email": "emptied",
  "users.zelle_phone": "emptied",
  "chat_messages.sender_id": "the words go, the row stays",
  "direct_messages.sender_id": "the words go, the row stays",
  "direct_messages.recipient_id": "the words go, the row stays",
  "bookings.student_id": "what was said goes, the session stays for the tutor's pay",
  "marketing_leads.email": "deleted",
  "school_invites.email": "deleted",
  "school_invites.accepted_user_id": "deleted, whichever email it was sent to",
  "school_assignments.student_user_ids": "taken out of the list",
  "sessions.zoom_attended_emails": "taken out of the list",
  "status_email_log.recipient_emails": "deleted, or taken out of the list",
  "tutor_affiliate_redemptions.parent_email": "deleted, or emptied",
  "guarantee_starts.student_clerk_id": "deleted, unless money was decided on it",
  "pro_guarantees.student_clerk_id": "deleted, unless money was decided on it",
  "pro_guarantee_claims.student_clerk_id": "the decision stays, with no name",
  "score_reports.student_clerk_id": "deleted, unless money was decided on it",
  "scholarship_claims.user_id": "the decision stays, with no name",
  "plan_cancellations.user_id": "the note goes",
  "seat_reservations.clerk_user_id": "the payment stays, with no name",
  "seat_reservations.parent_clerk_ids": "taken out of the list",
  "seat_reservations.parent_email": "emptied",
  "seat_reservations.parent_name": "emptied",
  "seat_reservations.parent_phone": "emptied",
  "seat_reservations.student_first_name": "emptied",
};

/** Left alone, and why. */
export const KEPT: Record<string, string> = {
  "users.clerk_id": "an id, for old payments",
  "work_photo_codes.student_id": "an id; the row is gone within a day, whoever it is",
  "subscriptions.user_id": "a payment record",
  "refunds.user_id": "a payment record",
  "plan_grants.user_id": "a payment record",
  "plan_grants.sponsor_user_id": "a payment record",
  "private_hour_purchases.user_id": "a payment record",
  "booking_changes.student_id": "which session moved, no words",
  "booking_changes.by_user_id": "which session moved, no words",
  "admin_view_as_log.target_user_id": "who the founder looked at, an id",
  "parent_invites.accepted_by_user_id": "an id, on the student's own invite",
  "parent_invites.claimed_by_user_id": "an id, on the student's own invite",
  "student_invites.accepted_by_user_id": "an id, on the parent's own invite",
  "family_messages.author_user_id": "an id; the messages go with the family",
  "scholarship_claim_events.actor_user_id": "an id, on a money decision",
  "tutor_applications.email":
    "an adult's application to teach, deleted with its files in /admin/applications",
  "tutor_applications.phone":
    "an adult's application to teach, deleted with its files in /admin/applications",
  "student_email_settings.daily_email": "a switch, not an address",
};

/** Goes when the row it belongs to does (deleting the quiz or exam deletes its answers). */
export const GOES_WITH: Record<string, string> = {
  "quiz_run_responses.student_id": "quiz_runs",
  "exam_responses.student_id": "exam_sittings",
  "catalog_practice_responses.student_id": "catalog_practice_sessions",
  "question_responses.student_id": "quiz_attempts",
};

/** Columns that hold a tutor's, a teacher's or our own id. Only a student or a parent is deleted this way. */
export const STAFF: readonly string[] = [
  "admin_view_as_log.admin_user_id",
  "catalog_assignments.educator_clerk_id",
  "cohort_homework.created_by_user_id",
  "cohorts.tutor_user_id",
  "crm_contacts.owner_user_id",
  "crm_notes.author_user_id",
  "family_message_drafts.requested_by_user_id",
  "family_message_drafts.sent_by_user_id",
  "live_events.host_user_id",
  "page_review_notes.author_name",
  "page_studio_helpers.first_name",
  "page_studio_helpers.user_id",
  "parent_session_notes.tutor_user_id",
  "payout_requests.approved_by_user_id",
  "payout_requests.tutor_user_id",
  "payout_requests.zelle_recipient_email",
  "payout_requests.zelle_recipient_phone",
  "pdf_processing_jobs.uploaded_by_user_id",
  "rejected_questions.rejected_by_user_id",
  "school_assignments.assigned_by_user_id",
  "school_classes.teacher_user_id",
  "school_invites.invited_by_user_id",
  "school_nudges.sent_by_user_id",
  "school_seats.removed_by_user_id",
  "session_transcripts.tutor_user_id",
  "sessions.pay_approved_by_user_id",
  "status_email_log.tutor_user_id",
  "tutor_affiliates.tutor_user_id",
  "tutor_assignments.tutor_user_id",
  "tutor_calendars.account_email",
  "tutor_calendars.tutor_user_id",
  "tutor_homework.assigned_by_user_id",
  "tutor_notes.tutor_user_id",
  "tutor_own_sessions.tutor_user_id",
  "tutor_private_notes.tutor_user_id",
  "tutor_session_plans.tutor_user_id",
  "tutor_settings.tutor_user_id",
  "tutor_settings.zoom_user_id",
  "tutor_student_prefs.tutor_user_id",
];
