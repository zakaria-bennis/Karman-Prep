// ============================================================
// What a payment event does to a plan (founder, 2026-11-29: "a refund never takes a plan back, and
// all the other stuff"). Each rule is a small pure function; the Stripe webhook acts on its answer
// (stripe-events.ts) and tells the founder (alerts.ts). Pure, safe anywhere.
//
//   refundRule        a full refund takes the plan or the package back; a partial one keeps it
//   installmentRule   a cohort installment Stripe gave up on pauses the Cohort plan; paid, it resumes
//   installmentsEnd   an installment plan that ends before every installment is paid pauses the
//                     Cohort plan once the paid time runs out
//   bankFailureRule   a bank payment that failed after the plan was already on takes it back
//   schoolSeatEndsAt  a school seat's Pro lasts the free year, then while the renewal is paid
//   bankFailed        a finished bank checkout whose money never arrived
// ============================================================

/** What was paid for, as a refund sees it. */
export type PaidFor =
  /** Pro: one renewing payment. */
  | "subscription"
  /** Private 10 or Private 20. */
  | "package"
  /** The cohort paid in full. */
  | "cohort"
  /** The cohort's $95 deposit, with installments to follow. */
  | "cohort-deposit"
  /** One of the cohort's three installments. */
  | "cohort-installment";

export type RefundAction =
  /** Pro ends now: the subscription is cancelled, no more payments. */
  | "end-subscription"
  /** The package or the cohort seat is taken back (the grant is revoked, nothing is deleted). */
  | "remove-grant"
  /** The deposit came back: the seat is taken back and the installments still to come are cancelled. */
  | "remove-grant-and-stop-installments"
  /** Nothing changes; the founder is told, and adjusts by hand if he means to. */
  | "keep";

/**
 * A refund. Only a full refund of the payment takes anything back. A partial refund keeps the plan:
 * it is how the guarantee's "half back" and goodwill refunds are paid, and the student keeps what
 * remains. A refunded installment also keeps the plan, since the rest of the cohort may still be paid;
 * the founder decides.
 */
export function refundRule(input: {
  paidFor: PaidFor;
  /** Cents paid, and cents refunded so far (Stripe's `amount` and `amount_refunded`). */
  amount: number;
  refunded: number;
}): RefundAction {
  const full = input.amount > 0 && input.refunded >= input.amount;
  if (!full) return "keep";
  switch (input.paidFor) {
    case "subscription":
      return "end-subscription";
    case "package":
    case "cohort":
      return "remove-grant";
    case "cohort-deposit":
      return "remove-grant-and-stop-installments";
    case "cohort-installment":
      return "keep";
  }
}

export type InstallmentAction =
  /** Paid. A paused Cohort plan is given back. */
  | "resume"
  /** Failed, and Stripe will try again: nothing changes yet. */
  | "wait"
  /** Failed, and Stripe has stopped trying: the Cohort plan is paused (not deleted). */
  | "pause";

/** A cohort installment's invoice. Stripe's own retries come first (its Smart Retries, set in the
 *  Dashboard); the plan is paused only once Stripe says there is no next attempt. */
export function installmentRule(input: {
  paid: boolean;
  /** Stripe's `next_payment_attempt` (Unix seconds), null once it has given up. */
  nextAttempt: number | null;
}): InstallmentAction {
  if (input.paid) return "resume";
  return input.nextAttempt ? "wait" : "pause";
}

/** An installment plan's Stripe subscription as installmentsEnd reads it (seconds, as Stripe has them). */
export interface InstallmentsState {
  /** How many installments the plan has, and how many weeks apart. */
  count: number;
  everyWeeks: number;
  /** Installments Stripe holds as paid, counted from its invoices (not from an event). */
  paid: number;
  /** Installments Stripe has billed, paid or still owed (a failed one it may retry). */
  billed: number;
  /** The newest installment is paid: its fortnight is the family's. */
  latestPaid: boolean;
  /** The end of the fortnight now running, null when Stripe gave none. */
  periodEnd: number | null;
  status: string;
  cancelAt: number | null;
  cancelAtPeriodEnd: boolean;
  endedAt: number | null;
  /** The deposit came back in full: the refund already took the seat back (refundRule). */
  depositRefunded: boolean;
}

export type InstallmentsEnd =
  /** It runs to its last installment, ended after it, or is a refund's business: nothing to do. */
  | { early: false }
  /** It ends before an installment is billed; `unpaid` counts every one not paid (owed or never to be
   *  billed). Access pauses at `pauseAt` (seconds). */
  | { early: true; unpaid: number; endsAt: number; pauseAt: number };

const WEEK = 7 * 24 * 3600;

/**
 * Whether an installment plan ends before every installment is paid (founder, 2026-12-17: "Pause
 * and email me"). Decided from what Stripe says was paid and when the plan ends, never from an
 * event's name: a plan that ends after its last installment, a refunded deposit, or one with no end
 * set, is not early. The installments Stripe would still bill before the end count as to be paid.
 * The family keeps the fortnight they paid for: access pauses when it runs out (or at the end, when
 * the newest installment was never paid, which the failed-installment pause already covers).
 */
export function installmentsEnd(s: InstallmentsState): InstallmentsEnd {
  if (s.depositRefunded) return { early: false };
  const endsAt =
    s.status === "canceled"
      ? (s.endedAt ?? s.cancelAt)
      : (s.cancelAt ?? (s.cancelAtPeriodEnd ? s.periodEnd : null));
  if (endsAt === null) return { early: false };
  const periodEnd = s.periodEnd ?? endsAt;
  // fortnights that would still start, and be billed, before the plan ends
  const toBill = Math.max(0, Math.round((endsAt - periodEnd) / (s.everyWeeks * WEEK)));
  // early only when an installment will never be billed at all: one billed and not paid is the
  // failed-installment pause's (installmentRule), until Stripe ends the plan over it
  if (s.count - Math.max(s.billed, s.paid) - toBill <= 0) return { early: false };
  const unpaid = s.count - s.paid - toBill;
  const pauseAt = s.latestPaid ? Math.max(periodEnd, endsAt) : endsAt;
  return { early: true, unpaid, endsAt, pauseAt };
}

export type BankFailureAction =
  /** A plan that was on while the bank sent the money ends: the subscription is cancelled. */
  | "end-subscription"
  /** Nothing was given before the money arrived (a package, a cohort seat): nothing to take back. */
  | "nothing";

/**
 * A bank payment that failed after Stripe accepted it. A new Pro plan is no longer paid from a bank
 * (founder, 2026-12-28); one that was, ends. A package or a cohort seat is only given when the money
 * arrives, so there is nothing to take back.
 */
export function bankFailureRule(mode: "subscription" | "payment"): BankFailureAction {
  return mode === "subscription" ? "end-subscription" : "nothing";
}

/** A finished checkout paid from a bank whose money never arrived, as Stripe holds it (with its
 *  payment or subscription read whole): the payment asks for a new way to pay, or the plan it opened
 *  has been ended (stripe-events.ts, onBankPaymentFailed). The payment pages then open a new payment
 *  and say the bank one didn't go through, instead of "your bank is sending the payment". */
export function bankFailed(session: {
  status: string | null;
  payment_status: string;
  payment_intent?: string | { status: string } | null;
  subscription?: string | { status: string } | null;
}): boolean {
  if (session.status !== "complete" || session.payment_status !== "unpaid") return false;
  const pi = session.payment_intent;
  if (pi && typeof pi !== "string")
    return pi.status === "requires_payment_method" || pi.status === "canceled";
  const sub = session.subscription;
  return (
    !!sub && typeof sub !== "string" && ["canceled", "incomplete_expired"].includes(sub.status)
  );
}

/** Renewal subscription states that keep a school's seats open. */
const SCHOOL_PAYING = new Set(["trialing", "active", "past_due"]);
const HOUR = 3_600_000;

/** The end of a date everywhere (12:00 UTC the next day), as purchase-access.ts counts an SAT day. */
export function endOfDayEverywhere(date: string): string {
  const midnight = Date.parse(`${date.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(midnight)) throw new Error(`Not a date: ${date}`);
  return new Date(midnight + 36 * HOUR).toISOString();
}

/**
 * When a school seat's Pro ends, from the school's own record: the free year runs to
 * `free_until` (the whole day); a renewal that is trialing, active or past due carries it to the end
 * of the period paid for, whichever is later. A cancelled renewal, or none, ends it with the free year.
 */
export function schoolSeatEndsAt(school: {
  freeUntil: string;
  renewal: { status: string; currentPeriodEnd: string | null } | null;
}): string {
  const freeEnd = endOfDayEverywhere(school.freeUntil);
  const r = school.renewal;
  if (!r || !SCHOOL_PAYING.has(r.status) || !r.currentPeriodEnd) return freeEnd;
  return Date.parse(r.currentPeriodEnd) > Date.parse(freeEnd) ? r.currentPeriodEnd : freeEnd;
}

/** Stripe answered that it has no such thing (a made-up id, another account's), as opposed to not
 *  answering at all. */
export const notAtStripe = (e: unknown): boolean => {
  const err = e as { code?: string; statusCode?: number } | null;
  return err?.code === "resource_missing" || err?.statusCode === 404;
};
