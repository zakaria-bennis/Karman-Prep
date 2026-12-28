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
          "Karman's portal shows the family no way to pay it: send them the invoice's payment page link, found on the invoice in Stripe.",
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
  /** Private sessions still booked after the package was taken back, each as a day and a time. */
  booked?: string[];
}): AlertText {
  return {
    subject: `Refund: ${input.what}, ${input.refunded}, ${who(input.buyer)}`,
    lines: [
      `${input.refunded} of ${input.paid} was refunded for ${input.what}.`,
      input.effect ??
        (input.removed
          ? "That is the whole payment, so the plan was taken back."
          : "That is not the whole payment, so the plan was kept. Change it in Admin, Plans if you mean to."),
      ...(input.booked?.length
        ? [
            "",
            "These sessions are still booked. Nothing was canceled. Ask the tutor to cancel any that should not happen:",
            ...input.booked,
          ]
        : []),
      "",
      ...about(input.buyer),
    ],
  };
}

/** A payment disputed at the payer's bank: opened, with the day to answer by, or settled. */
export function disputeText(input: {
  /** Null when the payment does not say (a renewal). */
  what: string | null;
  cents: number;
  /** Stripe's status for the dispute. */
  status: string;
  closed: boolean;
  /** Stripe's word for why: "fraudulent", "product_not_received". */
  reason: string;
  /** Unix seconds. */
  dueBy: number | null;
  /** Stripe's id for the payment, to find it by. */
  charge: string;
  buyer: Buyer;
}): AlertText {
  const amount = money(input.cents);
  const paid = `${amount} payment${input.what ? ` for ${input.what}` : ""}`;
  const find = `Find ${input.charge} in Stripe.`;
  if (input.closed) {
    const lost = input.status === "lost";
    const kept = input.status === "won" || input.status === "warning_closed";
    return {
      subject: `Dispute ${lost ? "LOST" : "settled"}: ${amount}, ${who(input.buyer)}`,
      lines: [
        lost
          ? `The bank gave the ${paid} back to the payer.`
          : `The dispute of the ${paid} is over${kept ? ", and the money stays with Karman" : ". Stripe says where the money is"}.`,
        lost
          ? "Nothing on the account was changed. To take the plan or the hours back, do it in Admin."
          : "Nothing on the account was changed.",
        find,
        "",
        ...about(input.buyer),
      ],
    };
  }
  const by = input.dueBy
    ? new Date(input.dueBy * 1000).toLocaleDateString("en-US", {
        timeZone: "America/Chicago",
        month: "long",
        day: "numeric",
      })
    : null;
  return {
    subject: `Payment DISPUTED: ${amount}, ${who(input.buyer)}${by ? `, answer by ${by}` : ""}`,
    lines: [
      `The payer asked their bank to take back the ${paid}. The reason given: ${input.reason.replaceAll("_", " ")}.`,
      by
        ? `Answer it in Stripe by ${by}. With no answer, the bank gives the money back.`
        : "Stripe names no day to answer by. Look at it there.",
      "Nothing on the account was changed: the plan and any sessions are still on. Change them in Admin if you mean to.",
      find,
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

/** An installment plan that ends before every installment is paid (founder, 2026-12-17: "Pause and
 *  email me"). Sent once per cancel, as soon as it is known, so there is time to call the family.
 *  `pauseOn` is the day access pauses; `pausedNow` when it already has. */
export function installmentsEndedText(input: {
  student: string;
  unpaid: number;
  of: number;
  amount: string;
  pauseOn: string;
  pausedNow: boolean;
  /** Stripe ended it after a failed payment, rather than a cancel. */
  failed: boolean;
  /** The plan is only set to end, so the family can still undo the cancel. */
  canUndo: boolean;
  buyer: Buyer;
}): AlertText {
  const left = input.unpaid === 1 ? "1 installment is" : `${input.unpaid} installments are`;
  return {
    subject: `Cohort installments canceled: ${input.student}, ${input.unpaid} of ${input.of} unpaid`,
    lines: [
      input.failed
        ? `Stripe ended ${input.student}'s Cohort installment plan after a payment failed.`
        : `${input.student}'s Cohort installment plan was canceled in Stripe, before every installment was paid.`,
      `${left} unpaid: ${input.amount} in all.`,
      input.pausedNow
        ? `${input.student}'s Cohort access is paused now. Nothing is deleted.`
        : `${input.student}'s Cohort access pauses on ${input.pauseOn}, when the time they paid for runs out. Nothing is deleted.${input.canUndo ? " If the family undoes the cancel before then, nothing pauses." : ""}`,
      "The family cannot pay the rest online: the plan is canceled in Stripe, and there is no button yet to turn the Cohort back on. Get in touch with the family.",
      "",
      ...about(input.buyer),
    ],
  };
}

/** A cancel the family undid before access paused: nothing pauses. */
export function installmentsKeptText(input: { student: string; buyer: Buyer }): AlertText {
  return {
    subject: `Cohort installments back on: ${input.student}`,
    lines: [
      `The cancel of ${input.student}'s Cohort installments was undone. The installments go on, and nothing pauses.`,
      "",
      ...about(input.buyer),
    ],
  };
}

/** An installment plan that ended, whose payments could not be read: nothing was paused. */
export function installmentsUnreadText(input: { subscription: string; why: string }): AlertText {
  return {
    subject: "Cohort installments ended, but Stripe could not be read",
    lines: [
      "A Cohort installment plan was canceled or ended. What the family paid could not be read from Stripe, so nothing was paused.",
      "Check the plan in Stripe. It is tried again each morning.",
      `Subscription ${input.subscription}. ${input.why}`,
    ],
  };
}
