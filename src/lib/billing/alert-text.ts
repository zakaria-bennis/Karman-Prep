// ============================================================
// The words of the founder's payment alerts (founder, 2026-11-29: "I would want to see alerts if/when
// someone buys a private package, a cohort seat, or even a Pro or a Practice subscription"). Plain
// text, one email per event. Pure: alerts.ts sends them, once each.
// ============================================================

import { formatPrice } from "@/lib/marketing/offer";

/** "$69", or "$34.50" when there are cents. */
export function money(cents: number): string {
  const n = cents / 100;
  return Number.isInteger(n) ? formatPrice(n) : `$${n.toFixed(2)}`;
}

/** Who paid, as the alert shows them. */
export interface Buyer {
  name: string | null;
  email: string | null;
  phone: string | null;
  /** "student", "parent", or null when no account is known yet. */
  role: string | null;
}

export interface AlertText {
  subject: string;
  lines: string[];
}

const who = (b: Buyer) => b.name || b.email || "someone";

function about(b: Buyer): string[] {
  return [
    `Name: ${b.name ?? "not given"}`,
    `Email: ${b.email ?? "not given"}`,
    `Phone: ${b.phone ?? "not given"}`,
    `Account: ${b.role === "parent" ? "parent" : b.role === "student" ? "student" : "not known yet"}`,
  ];
}

/** A purchase: a plan, a package or a cohort seat. */
export function saleText(sale: {
  /** "Pro, monthly", "Private 20", "The 9-week SAT cohort". */
  what: string;
  /** "$69", "$2,495". */
  amount: string;
  buyer: Buyer;
  /** Paid from a bank: the alert is sent when the money arrives, and says so. */
  bank: boolean;
  /** A private package, bought with no call first: the next step is to assign the tutor. */
  tutor: boolean;
  /** A Cohort seat's bank payment that arrived once its SAT day had begun (admin-only words). */
  late?: boolean;
}): AlertText {
  return {
    subject: `SALE: ${sale.what}, ${sale.amount}, ${who(sale.buyer)}`,
    lines: [
      `${sale.what} was bought for ${sale.amount}.`,
      sale.bank
        ? "Paid by bank transfer. The money has arrived."
        : "Paid by card or wallet. The money is in.",
      ...(sale.late ? ["Late: landed on or after the SAT date."] : []),
      ...(sale.tutor ? ["Next: assign their tutor in Admin, under Private."] : []),
      "",
      ...about(sale.buyer),
    ],
  };
}

/** One of the cohort's installments, paid. */
export function installmentPaidText(input: {
  n: number;
  of: number;
  amount: string;
  buyer: Buyer;
  /** The Cohort plan had been paused for this installment and is back on. */
  resumed: boolean;
}): AlertText {
  return {
    subject: `Cohort installment ${input.n} of ${input.of} paid, ${input.amount}, ${who(input.buyer)}`,
    lines: [
      `Cohort installment ${input.n} of ${input.of} was paid: ${input.amount}.`,
      ...(input.resumed ? ["The Cohort plan was paused for this payment. It is back on."] : []),
      "",
      ...about(input.buyer),
    ],
  };
}

/** A cohort installment that failed. `retryOn` is the next attempt's date, or null once Stripe stopped. */
export function installmentFailedText(input: {
  amount: string;
  buyer: Buyer;
  retryOn: string | null;
}): AlertText {
  return input.retryOn
    ? {
        subject: `Cohort installment failed, ${input.amount}, ${who(input.buyer)}`,
        lines: [
          `A cohort installment of ${input.amount} failed. Stripe will try again on ${input.retryOn}. Nothing changes yet.`,
          "",
          ...about(input.buyer),
        ],
      }
    : {
        subject: `Cohort PAUSED: installment not paid, ${who(input.buyer)}`,
        lines: [
          `Stripe could not collect a cohort installment of ${input.amount} and has stopped trying.`,
          "The Cohort plan is paused. Nothing is deleted, and it comes back on by itself once the payment is made.",
          "Get in touch with the family.",
          "",
          ...about(input.buyer),
        ],
      };
}

/** A refund, and what it did to the plan. */
export function refundText(input: {
  what: string;
  /** "$2,495" and "$1,247.50". */
  paid: string;
  refunded: string;
  buyer: Buyer;
  /** What the refund did: taken back, or kept (a partial refund, an installment). */
  removed: boolean;
  /** Said instead of what happened to the plan (extra hours: how many still count). */
  effect?: string;
}): AlertText {
  return {
    subject: `Refund: ${input.what}, ${input.refunded}, ${who(input.buyer)}`,
    lines: [
      `${input.refunded} of ${input.paid} was refunded for ${input.what}.`,
      input.effect ??
        (input.removed
          ? "That is the whole payment, so the plan was taken back."
          : "That is not the whole payment, so the plan was kept. Change it in Admin, Plans if you mean to."),
      "",
      ...about(input.buyer),
    ],
  };
}

/** A bank payment that failed after Stripe accepted it. */
export function bankFailedText(input: {
  what: string;
  amount: string;
  buyer: Buyer;
  ended: boolean;
}): AlertText {
  return {
    subject: `Bank payment FAILED: ${input.what}, ${input.amount}, ${who(input.buyer)}`,
    lines: [
      `The bank payment of ${input.amount} for ${input.what} failed.`,
      input.ended
        ? "The plan had been on while the bank sent the money. It has been taken back."
        : "Nothing had been given yet, so nothing was taken back.",
      "",
      ...about(input.buyer),
    ],
  };
}
