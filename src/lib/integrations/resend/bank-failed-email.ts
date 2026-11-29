// ============================================================
// The email a buyer gets when their bank payment fails (src/emails/BankPaymentFailed.tsx), sent
// through the checked transactional sender. Server only.
// ============================================================

import { render } from "@react-email/components";
import {
  BANK_FAILED_SUBJECT,
  BankPaymentFailed,
  type BankPaymentFailedProps,
} from "@/emails/BankPaymentFailed";
import { resend, FROM } from "./client";
import { sendCheckedEmail } from "./send-checked-email";

/** Throws when the provider refuses it, so the caller can log it. */
export async function sendBankFailedEmail(to: string, props: BankPaymentFailedProps) {
  const html = await render(BankPaymentFailed(props));
  return sendCheckedEmail(resend, { from: FROM, to, subject: BANK_FAILED_SUBJECT, html });
}
