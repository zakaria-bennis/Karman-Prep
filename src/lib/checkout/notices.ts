/*
 * Why a package could not be bought, carried to the page the buyer lands on as `?said=<code>` (a
 * fixed code, never free text). Safe anywhere.
 */

export const CHECKOUT_NOTICES = {
  /** Founder, 2026-12-02: "Cohort students cannot buy one-on-one hours." */
  "cohort-hours": "Private hours aren't offered with the Cohort.",
  /** A package counts until the SAT date on the profile (src/lib/plans/purchase-access.ts). */
  "sat-date":
    "Private hours count until the SAT, and the SAT date on the profile has passed. Set the next SAT date in My SAT first.",
  /** The same, said to a parent: the student sets the SAT date in their own My SAT. */
  "sat-date-parent":
    "Private hours count until the SAT, and your student's SAT date has passed. Ask them to set the next SAT date in My SAT first.",
  /** An admin looking at a family's portal: a package would land on the admin's own account. */
  "admin-view": "Packages are bought from the family's own account.",
  /** Paid, but refused afterwards (only a race can do it): no hours added, the money goes back. */
  "cohort-refund":
    "Private hours aren't offered with the Cohort, so none were added. We'll refund this payment.",
  /** Paid just after the sale ended at midnight Central as the SAT day began (only a race at the
   *  cutoff can do it; the payment page expires then): the hours give no access, the money goes back.
   *  Proposed 2026-12-08, awaiting the founder's yes (W5). */
  "late-refund":
    "Your SAT date passed before this payment went through, so these hours don't count. We'll refund this payment.",
} as const;

/** Said by the Schedule's extra hours to a student without Private 10 or 20 (only a stale tab can
 *  ask). Proposed 2026-12-08, awaiting the founder's yes (W3). */
export const HOURS_NEED_PRIVATE = "Extra hours come with Private 10 and Private 20.";

/** The two ways a paid package is refused afterwards. */
export type RefusedNotice = "cohort-refund" | "late-refund";

export type CheckoutNotice = keyof typeof CHECKOUT_NOTICES;

/** The line for a `?said=` code, or null for anything else. */
export function noticeOf(code: string | null | undefined): string | null {
  // own keys only: `?said=__proto__` or `?said=toString` is not a notice
  return code && Object.hasOwn(CHECKOUT_NOTICES, code)
    ? CHECKOUT_NOTICES[code as CheckoutNotice]
    : null;
}

/** A path with the notice added. */
export function withNotice(path: string, code: CheckoutNotice): string {
  return `${path}${path.includes("?") ? "&" : "?"}said=${code}`;
}
