// Who may pay for the tutor plan, asked before Stripe opens (start-checkout.ts) and again on the page
// a refused account lands on (/tutors/welcome). The rule itself is mayBuyTutorPlan in rules.ts.

import { getPlan } from "@/lib/plans";
import { section } from "@/lib/marketing/site-copy";
import { mayBuyTutorPlan } from "./rules";

/** The page after paying, and for an account that cannot hold the plan. */
export const TUTOR_WELCOME_PATH = "/tutors/welcome";
/** The same page as Stripe sends a tutor back to it. The mark only chooses words ("Confirming your plan"): anyone can
 *  type it, so nothing is ever opened, or believed paid, because of it. */
export const TUTOR_WELCOME_FROM_STRIPE = `${TUTOR_WELCOME_PATH}?from=stripe`;

/** What a refused account is, in the words it reads. */
export type RefusedAs = "parent" | "student" | "team";

/** What this account is when it must not be sent to Stripe for the tutor plan, or null when it may pay. `role` is its
 *  `users.role`, null when it has no record yet. */
export async function tutorPlanRefused(
  clerkId: string,
  role: string | null
): Promise<RefusedAs | null> {
  const held = role === "student" ? (await getPlan(clerkId)).sources : [];
  return mayBuyTutorPlan(role, held) ? null : refusedAs(role);
}

export function refusedAs(role: string | null): RefusedAs {
  return role === "parent" || role === "student" ? role : "team";
}

/** The same words on one line, for a checkout that answers with an error. */
export function tutorPlanRefusal(as: RefusedAs): string {
  const words = section(145);
  return `${words[`${as} headline`]}. ${words["refused text"].replace("{email}", "It")}`;
}
