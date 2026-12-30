// What people are told about a Cohort seat held with the deposit: everything in Pro opens two weeks before
// the first class, or right away when paid in full (founder, 2026-12-28). `at` is the opening
// (cohort-opening.ts), or null while the class has no day yet. One place, so the payment page, the emails
// and the portals say the same. Pure, safe on the client.
import { DEPOSIT_OPENS, FULL_PAYMENT } from "@/lib/marketing/offer";
import { openingDay } from "./cohort-opening";

type At = string | null;

/** "on February 15, two weeks before the first class", or "two weeks before the first class". */
export const opensWhen = (at: At, before: string = DEPOSIT_OPENS.before) =>
  at ? `on ${openingDay(at)}, ${before}` : before;

/** Before paying the deposit. */
export const depositPayWords = (at: At) =>
  `Everything in Pro opens ${opensWhen(at)}. Pay in full and it opens right away, with ${FULL_PAYMENT.gift}.`;

/** Said to the student, in their portal: the bar on the Free plan, and Settings' plan. */
export const seatWaitsLine = (at: At) =>
  `Your Cohort opens ${opensWhen(at, "two weeks before your first class")}.`;

/** Said to a parent, beside their student's plan. */
export const childWaitsLine = (at: At) => `The Cohort opens ${opensWhen(at)}`;

/** A Pro plan that goes on until the seat opens, said before the deposit is paid. */
export const staysUntilLine = (names: readonly string[], student: string | null) =>
  `${student ? `${student}'s` : "Your"} ${names.join(" and ")} ${names.length > 1 ? "plans stay on until then and end" : "plan stays on until then and ends"} that day. Any time left on ${names.length > 1 ? "them" : "it"} isn't refunded.`;

/** The same for a parent, when the student's plans cannot be named. */
export const ifStaysUntilLine = (firstName: string | null) =>
  `If ${firstName?.trim() || "your student"} already has a Pro plan, it stays on until then and ends that day. Any time left on it isn't refunded.`;

/** Before paying for Pro while a Cohort seat waits to open: what becomes of the plan that day. */
export const proUntilCohortLine = (at: At, student: string | null, year: boolean) => {
  const opens = `${student ? `${student}'s` : "Your"} Cohort opens ${opensWhen(at)}, and it includes everything in Pro.`;
  return year
    ? `${opens} This plan is one payment and keeps running for its 12 months.`
    : `${opens} This plan ends that day, so you won't be billed for it again. Any time left on it isn't refunded.`;
};
