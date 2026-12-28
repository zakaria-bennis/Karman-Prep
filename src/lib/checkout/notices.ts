/*
 * Why a package could not be bought, carried to the page the buyer lands on as `?said=<code>` (a
 * fixed code, never free text). Safe anywhere.
 */
import { CONTACT } from "@/lib/marketing/offer";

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
  /** An admin looking at a family's portal: a package would land on the admin's own account. */
  "admin-view": "Packages are bought from the family's own account.",
  /** Paid, but refused afterwards (only a race can do it): no hours added, the money goes back. */
  "cohort-refund":
    "Private hours aren't offered with the Cohort, so none were added. We'll refund this payment.",
  /** A package's paid page, opened again once its payment was refunded or disputed. True whether or not
   *  its hours were ever added. */
  "payment-back": `This payment was refunded or is disputed with the bank, so this page adds no hours. Email ${CONTACT.billing} with any questions.`,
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
  /** The link to pay for a class, opened again by a student who already bought a Cohort seat. */
  "cohort-bought": "You already have a Cohort seat, so you don't need to buy another one.",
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

/** What a paid page says in place of its welcome, by what the payment came to (plan-pay.ts), or null. */
export function insteadOfWelcome(state: string): string | null {
  if (state === "refused") return CHECKOUT_NOTICES["cohort-refund"];
  return state === "returned" ? CHECKOUT_NOTICES["payment-back"] : null;
}

/** A path with the notice added. */
export function withNotice(path: string, code: CheckoutNotice): string {
  return `${path}${path.includes("?") ? "&" : "?"}said=${code}`;
}
