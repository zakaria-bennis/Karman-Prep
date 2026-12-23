// ============================================================
// The list of visitors who asked to hear from Karman (Resend audience).
// ============================================================

import { resend } from "./client";

/** Adds a visitor email to the Resend audience for nurture emails */
export async function addToWaitlist(email: string) {
  const audienceId = process.env.RESEND_AUDIENCE_ID;
  if (!audienceId) return;

  return resend.contacts.create({
    audienceId,
    email,
    unsubscribed: false,
  });
}
