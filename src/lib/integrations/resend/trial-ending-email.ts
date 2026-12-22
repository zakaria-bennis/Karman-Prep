// The reminder a student gets about a day before a free trial's first payment
// (src/emails/TrialEnding.tsx), sent through the checked transactional sender. Server only.
import { render } from "@react-email/components";
import { TrialEnding, trialEndingSubject, type TrialEndingProps } from "@/emails/TrialEnding";
import { resend, FROM } from "./client";
import { sendCheckedEmail } from "./send-checked-email";

/** Throws when the provider refuses it, so the caller can log it. */
export async function sendTrialEndingEmail(to: string, props: TrialEndingProps) {
  const html = await render(TrialEnding(props));
  return sendCheckedEmail(resend, { from: FROM, to, subject: trialEndingSubject(props), html });
}
