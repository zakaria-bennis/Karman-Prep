// Tutor pay: the rules, pure so they are unit-tested (rules.test.ts).
//
// The pay record of a session is its sessions row. What already existed before this file:
//   - a tutor has one hourly rate (users.hourly_rate), the same for a Private session and a class;
//   - sending a Private session's status sets payout_status 'pending' and fixes the amount
//     (hours taught, in 15-minute steps, times the rate that day: src/lib/payouts/compute-amount.ts);
//   - a Private session the student didn't come to is paid in full, with no status (./missed.ts);
//   - the tutor's own Pay out button moves the money through Stripe ('requested', then 'approved'
//     while it is at Stripe, then 'paid' when it reaches their bank);
//   - a class that was held is paid once, for its planned time, at the same rate (founder, 2027-01-01: "One hour
//     of class is paid like one hour of private tutoring"): ./classes.ts, made by its attendance;
//   - a workshop that was held is paid as a class is, on a sessions row of its own: ./workshops.ts.
// What this adds: the admin's approval and a hold (sessions.pay_approved_at, pay_held_at), and his
// setting for whether pay waits for approval at all (./setting.ts).
import { z } from "zod";

export type PayState =
  /** No pay: a class nobody took the attendance of, a Private session held whose status has not gone out, or one that was canceled. */
  | "none"
  /** Pay record made, waiting on the admin. */
  | "ready"
  /** Approved: the tutor can pay it out. */
  | "approved"
  /** Put on hold by the admin. */
  | "held"
  /** The tutor pressed Pay out; the money is on its way through Stripe. */
  | "sending"
  /** In the tutor's bank. */
  | "paid";

export interface PayRecord {
  /** The session's own: "no_show" is paid in full, "cancelled" is not paid. */
  status: string;
  payout_status: string | null;
  pay_approved_at: string | null;
  pay_held_at: string | null;
}

/**
 * Where one session's pay stands. `needsApproval` is the admin's setting (./setting.ts): when on, a
 * status makes pay "ready" and only his approval makes it "approved"; when off, a status makes it
 * "approved" at once. A hold holds either way. A canceled session has no pay to ask for, and one the student
 * missed has all of it; what has left already is said as it is. The admin's page, the tutor's page and Pay out
 * all ask here.
 */
export function payStateOf(s: PayRecord, needsApproval: boolean): PayState {
  switch (s.payout_status) {
    case "paid":
      return "paid";
    case "requested":
    case "approved":
      return "sending";
    case "pending":
      if (s.status === "cancelled") return "none";
      if (s.pay_held_at) return "held";
      return s.pay_approved_at || !needsApproval ? "approved" : "ready";
    default:
      return "none";
  }
}

/** How a workshop is named beside Private sessions and classes. */
export const workshopName = (title: string | null | undefined) =>
  title ? `Workshop: ${title}` : "Workshop";

/** The words for a state, as the admin reads them on a row. */
export const PAY_WORDS: Record<PayState, string> = {
  none: "Not in pay",
  ready: "Ready",
  approved: "Approved",
  held: "On hold",
  sending: "Sending",
  paid: "Paid",
};

export interface PayTotals {
  ready: number;
  approved: number;
  held: number;
  sending: number;
  paid: number;
  /** Sessions waiting on the admin. */
  waiting: number;
}

/** Dollars in each state, to the cent. */
export function payTotals(rows: readonly { state: PayState; amount: number | null }[]): PayTotals {
  const t: PayTotals = { ready: 0, approved: 0, held: 0, sending: 0, paid: 0, waiting: 0 };
  for (const r of rows) {
    if (r.state === "none") continue;
    t[r.state] = Math.round((t[r.state] + (r.amount ?? 0)) * 100) / 100;
    if (r.state === "ready") t.waiting += 1;
  }
  return t;
}

/** An hourly rate the admin may set: whole cents, from nothing to $500. 32.55 times 100 is
 *  3254.9999999999995 to a computer, so the cents are compared loosely. */
export const rateSchema = z
  .number({ message: "Type the rate as a number." })
  .min(0, "A rate can't be below zero.")
  .max(500, "That rate looks too high. $500 an hour is the most.")
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use dollars and cents.");

/** The hourly rate a pay record was made at. Only its amount is kept, so it is what gives that amount: today's rate when
 *  it does, to the cent, else the amount by the hour. */
export function rateOf(r: {
  amount: number | null;
  /** The minutes that were paid. */
  minutes: number;
  now: number | null;
}): number | null {
  const { amount, minutes, now } = r;
  if (amount === null || !(minutes > 0)) return null;
  const made = (rate: number) => Math.round((rate * 100 * minutes) / 60) / 100;
  return now !== null && made(now) === amount ? now : Math.round((amount * 6000) / minutes) / 100;
}
