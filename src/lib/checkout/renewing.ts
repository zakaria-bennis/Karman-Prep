// The renewing plans a Private package or a Cohort seat replaces (package-rules.ts, pro-until-cohort.ts).

/** Each is included whole in a package and a Cohort seat (offer.ts). "practice" is no longer sold
 *  (2026-12-20); it stays so a subscription row from before then still ends rather than billing beside a
 *  package. */
export const REPLACED = new Set(["practice", "pro"]);
/** Stripe statuses that bill no more. */
export const ENDED = new Set(["canceled", "incomplete_expired"]);
/** Our records' statuses of a plan that bills, or will once its first payment lands. */
export const BILLING = ["active", "trialing", "past_due", "paused", "unpaid", "incomplete"];
/** On a subscription set to end when a Cohort seat opens: the deposit's checkout. */
export const ENDS_WITH_COHORT = "ends_with_cohort";
