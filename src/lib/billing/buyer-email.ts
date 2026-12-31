// ============================================================
// The email the buyer gets when their bank payment fails (founder, 2026-11-29: "Yeah, they should
// get an email"): once per checkout, by the same guard as the founder's alerts (alerts.ts), with a
// button back to the payment page, which opens a new payment and says the bank one didn't go
// through. An email the provider refuses gives its claim back and throws, so Stripe sends the event
// again and the email goes then. Server only.
// ============================================================

import { bankFailed } from "@/lib/mail/parent";
import { sendMail } from "@/lib/mail/send";
import { appUrl } from "@/lib/reserve/notify";
import { MARCH_PROGRAM, PRIVATE_PACKAGES, PRO_PLAN } from "@/lib/marketing/offer";
import { seatPayPath } from "@/lib/reserve/pay-path";
import { claimOnce, releaseClaim } from "./alerts";

export type BankFailed = Parameters<typeof bankFailed>[0];

/** What was being paid for, as the buyer reads it. */
export function buyerWhat(planId: string): string {
  const pkg = PRIVATE_PACKAGES.find((p) => p.id === planId);
  if (pkg) return pkg.name;
  if (planId === "pro") return PRO_PLAN.name;
  if (planId === "cohort") return `the ${MARCH_PROGRAM.planName}`;
  return "your Karman plan";
}

/** The page to pay again on: the reserved seat's own payment page, or the plan's, which opens a new
 *  payment saying the bank one didn't go through (after sign-in, when needed). A seat's link carries
 *  the parent's own token, as the links in their other emails do: the parent this email goes to may have
 *  no account, when the student made the reservation. */
export function payAgainUrl(input: {
  checkoutSessionId: string;
  seat?: { id: string; parentToken: string | null } | null;
  /** The page it was paid on, when it has its own. */
  page?: string | null;
}) {
  const { seat } = input;
  if (input.page) return `${appUrl()}${input.page}`;
  if (!seat) return `${appUrl()}/checkout/pay?s=${input.checkoutSessionId}`;
  return `${appUrl()}${seatPayPath(seat.id, { parentToken: seat.parentToken })}`;
}

/** Sends the buyer's email once for this checkout. */
export async function emailBuyerBankFailed(input: {
  checkoutSessionId: string;
  to: string | null;
  props: BankFailed;
}): Promise<void> {
  const { to, props } = input;
  if (!to) return;
  const key = `bank-failed-email:${input.checkoutSessionId}`;
  if (!(await claimOnce(key, "bank-failed-email"))) return;
  let ok = false;
  try {
    ok = await sendMail(to, bankFailed(props), { once: key });
  } finally {
    if (!ok) await releaseClaim(key);
  }
}
