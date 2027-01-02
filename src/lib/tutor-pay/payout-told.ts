// What the founder is told when a tutor's money is in their Stripe balance and not in their bank: from the
// payout itself (tutor/_portal/payout-actions.ts) and from Stripe's own message, which can come days later
// (api/webhooks/stripe-connect). Once per request, whichever sees it first; Today clears both when the
// request's sessions are settled (admin/portal/payment-alerts.ts). Server only.
import { alertOnce } from "@/lib/billing/alerts";

export interface PayoutTold {
  requestId: string;
  /** The tutor's name, or their email when they have none. */
  tutor: string;
  /** Their Stripe account, "acct_…". */
  account: string;
  /** What Karman sent to it, and what was to go on to their bank, in dollars. */
  gross: number;
  net: number;
  /** Stripe's own words. */
  why: string;
}

const inBalance = (p: PayoutTold) =>
  `Karman sent ${p.tutor} $${p.gross.toFixed(2)}, and it went into their Stripe balance.`;
const NOT_TWICE = "The tutor can't ask for it again, so nothing is paid twice.";

/** Stripe refused to send it on, or the bank sent it back. */
export const tellPayoutFailed = (p: PayoutTold): Promise<boolean> =>
  alertOnce(`payout-failed:${p.requestId}`, "payout-failed", {
    subject: `A tutor payout of $${p.net.toFixed(2)} didn't reach the bank`,
    lines: [
      `${inBalance(p)} It is still there: it did not reach their bank.`,
      NOT_TWICE,
      `In Stripe, Connect: open ${p.account}, check the bank account, and pay out $${p.net.toFixed(2)} from the balance. Then mark request ${p.requestId} and its sessions paid.`,
      `Stripe's answer: ${p.why}.`,
    ],
  });

/** Stripe gave no clear answer, so the money may be on its way to the bank already. */
export const tellPayoutUnclear = (p: PayoutTold): Promise<boolean> =>
  alertOnce(`payout-unclear:${p.requestId}`, "payout-unclear", {
    subject: `CHECK STRIPE: a tutor payout of $${p.net.toFixed(2)} may or may not have gone to the bank`,
    lines: [
      `${inBalance(p)} Stripe did not answer clearly when it was sent on to their bank.`,
      NOT_TWICE,
      `Look first, before you pay anything. In Stripe, Connect: open ${p.account} and look in its payouts for $${p.net.toFixed(2)} with metadata request_id ${p.requestId}.`,
      `If it is there, it went out: don't pay it again. Mark request ${p.requestId} and its sessions paid.`,
      `If it is not there, the money is still in the balance: pay out $${p.net.toFixed(2)} from it, once. Then mark request ${p.requestId} and its sessions paid.`,
      `Stripe's answer: ${p.why}.`,
    ],
  });
