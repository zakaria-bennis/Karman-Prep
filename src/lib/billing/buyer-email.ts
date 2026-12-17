// ============================================================
// The email the buyer gets when their bank payment fails (founder, 2026-11-29: "Yeah, they should
// get an email"): once per checkout, by the same guard as the founder's alerts (alerts.ts), with a
// button back to the payment page, which opens a new payment and says the bank one didn't go
// through. Never throws: a failed email must not fail the webhook. Server only.
// ============================================================

import { appUrl, captured } from "@/lib/reserve/notify";
import { MARCH_PROGRAM, PRACTICE_PLAN, PRIVATE_PACKAGES, PRO_PLAN } from "@/lib/marketing/offer";
import {
  BANK_FAILED_BUTTON,
  BANK_FAILED_FOOT,
  BANK_FAILED_SUBJECT,
  bankFailedLines,
  type BankPaymentFailedProps,
} from "@/emails/BankPaymentFailed";
import { claimOnce } from "./alerts";

/** What was being paid for, as the buyer reads it. */
export function buyerWhat(planId: string): string {
  const pkg = PRIVATE_PACKAGES.find((p) => p.id === planId);
  if (pkg) return pkg.name;
  if (planId === "practice") return PRACTICE_PLAN.name;
  if (planId === "pro") return PRO_PLAN.name;
  if (planId === "cohort") return `the ${MARCH_PROGRAM.planName}`;
  return "your Karman plan";
}

/** The page to pay again on: the reserved seat's own payment page, or the plan's, which opens a new
 *  payment saying the bank one didn't go through (after sign-in, when needed). */
export function payAgainUrl(input: { checkoutSessionId: string; reservationId?: string | null }) {
  return input.reservationId
    ? `${appUrl()}/reserve/pay?id=${input.reservationId}`
    : `${appUrl()}/checkout/pay?s=${input.checkoutSessionId}`;
}

/** Sends the buyer's email once for this checkout. */
export async function emailBuyerBankFailed(input: {
  checkoutSessionId: string;
  to: string | null;
  props: BankPaymentFailedProps;
}): Promise<void> {
  const { to, props } = input;
  if (!to) return;
  try {
    if (!(await claimOnce(`bank-failed-email:${input.checkoutSessionId}`, "bank-failed-email")))
      return;
    const lines = [
      ...bankFailedLines(props),
      `${BANK_FAILED_BUTTON}: ${props.payUrl}`,
      BANK_FAILED_FOOT,
    ];
    if (await captured(BANK_FAILED_SUBJECT, lines, to).catch(() => false)) return;
    if (!process.env.RESEND_API_KEY) return;
    const { sendBankFailedEmail } = await import("@/lib/integrations/resend/bank-failed-email");
    await sendBankFailedEmail(to, props);
  } catch (e) {
    console.error("[billing] the buyer's bank-failed email was not sent", e);
  }
}
