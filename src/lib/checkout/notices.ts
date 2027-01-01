/*
 * Why a package could not be bought, carried to the page the buyer lands on as `?said=<code>` (a
 * fixed code, never free text). Safe anywhere.
 */
import { CONTACT, PRO_PLAN } from "@/lib/marketing/offer";

export const CHECKOUT_NOTICES = {
  /** Founder, 2026-12-02: "Cohort students cannot buy one-on-one hours." */
  "cohort-hours": "Private hours aren't offered with the Cohort.",
  /** A package is sold for an SAT still ahead (founder, 2026-12-08). Its hours never end with the
   *  SAT (founder, 2026-12-17), so this says nothing about them ending. */
  "sat-date":
    "Packages are sold for an SAT that's still ahead, and the SAT date on the profile has passed. Set the next SAT date in My SAT first.",
  /** The same, said to a parent: the student sets the SAT date in their own My SAT. */
  "sat-date-parent":
    "Packages are sold for an SAT that's still ahead, and your student's SAT date has passed. Ask them to set the next SAT date in My SAT first.",
  /** Pro on a parent's own account would reach no student: Account has the way to pay for the student's. */
  "pro-parent": `${PRO_PLAN.name} goes on your student's own account. If Plan below has no "Get ${PRO_PLAN.name}" button, their plan already includes it.`,
  /** A tutor's or a teacher's account: its portal shows no student's plan. */
  "staff-plan":
    "This is a tutor or teacher account, so a student's plan can't be bought from it. Sign out, then sign in as the student or a parent.",
  /** An admin looking at a family's portal: a package would land on the admin's own account. */
  "admin-view": "Packages are bought from the family's own account.",
  /** Paid, but refused afterwards (only a race can do it): no hours added, the money goes back. */
  "cohort-refund":
    "Private hours aren't offered with the Cohort, so none were added. We'll refund this payment.",
  /** Paid, then refunded in full or disputed at the bank (billing/given-back.ts). True whether or not its hours
   *  were ever added. */
  "payment-returned": `This payment was refunded, or your bank is reviewing it, so this page adds no hours. Questions? Email ${CONTACT.billing}.`,
  /** One free trial per card (billing/one-trial.ts): the card had one, and the first payment was refused. */
  "trial-unpaid":
    "This card or payment account already had a free trial, so your first payment was due today, and it didn't go through. Pro isn't on yet. On the next page you can pay another way.",
  /** Pro was paid for in another tab, or by a parent, a moment before (billing/two-pro.ts). */
  "second-pro": `You already have ${PRO_PLAN.name}, so this second plan was stopped. Nothing was charged for it.`,
  /** Founder's words, 2026-12-08 (W2): a Cohort seat whose class has ended, or whose SAT day has
   *  begun in Central. The Plan screen shows a "Book a call" link with it (SettingsPlan.tsx). */
  "cohort-ended":
    "This cohort has ended, so this seat can no longer be purchased. Book a call and we'll find your next one.",
  /** The link to pay for a class that will not run (offer.ts NOT_RUNNING; founder, 2026-12-27: no
   *  deposit is taken for it). The Plan screen shows a "Reserve a seat" link with it. */
  "cohort-not-running":
    "This class isn't running, so its seat can't be purchased. You can reserve a seat in the next one.",
  /** Pro asked for by a student whose plan has all of it: the Cohort, a Private package or a gift. */
  "has-pro": "Your plan already includes everything in Pro, so you don't need to buy it.",
  /** Pro bought again by a student who pays for it, on or paused: nothing was charged. */
  "own-pro": `You already have a ${PRO_PLAN.name} plan, so nothing was bought. You can change it here. If you canceled it, press "Keep my plan" first.`,
  /** The same, when a parent pays for it: only they can change it. */
  "parent-pays": `Your parent pays for your ${PRO_PLAN.name}, so nothing was bought. Ask them to change it.`,
  /** The page to pay for a student's hours, left open while the parent disconnected from them. */
  "not-connected":
    "You aren't connected to this student now, so no hours were bought and nothing was charged. Connect first.",
  /** The link to pay for a class, opened again by a student who already bought a Cohort seat. */
  "cohort-bought": "You already have a Cohort seat, so you don't need to buy another one.",
  /** A Cohort seat paid for a moment ago, before Stripe's message about it arrived (cohort-twice.ts). */
  "seat-on-its-way": `Your Cohort payment went through, so don't pay again. Your seat shows here soon. If it doesn't by tomorrow, email ${CONTACT.billing}.`,
  /** Checkout broke on the way to payment (checkout/start: a throw, Stripe's 5xx, or no email on the
   *  account). The portal's own words, already said when Stripe's billing page will not open
   *  (SettingsPlan.tsx); the public Billing page says its own "plan trouble" line for the same code. */
  "checkout-failed": `Billing didn't open. Email ${CONTACT.billing} and we'll sort it out.`,
} as const;

/** Said by the Schedule's extra hours to a student without Private 10 or 20 (only a stale tab can
 *  ask). Founder's words, 2026-12-08 (W3). */
export const HOURS_NEED_PRIVATE = "Extra hours are for students on a Private plan.";

export type CheckoutNotice = keyof typeof CHECKOUT_NOTICES;

/** The line for a `?said=` code, or null for anything else. */
export function noticeOf(code: string | null | undefined): string | null {
  // own keys only: `?said=__proto__` or `?said=toString` is not a notice
  return code && Object.hasOwn(CHECKOUT_NOTICES, code)
    ? CHECKOUT_NOTICES[code as CheckoutNotice]
    : null;
}

/** Where the button under a refusal goes: a first payment that failed is paid again on the Plan screen,
 *  which also shows the plan they have. */
export const afterRefusal = (said: CheckoutNotice, next: string): string =>
  said === "trial-unpaid" || said === "second-pro"
    ? "/dashboard/student?page=account&folder=plan"
    : next;

/** A path with the notice added. */
export function withNotice(path: string, code: CheckoutNotice): string {
  return `${path}${path.includes("?") ? "&" : "?"}said=${code}`;
}
