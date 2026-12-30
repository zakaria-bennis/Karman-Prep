// Which screen /tutors/welcome shows, decided here from the account's own record and its subscription. The address
// only chooses between two sets of words for an account with no plan (see TUTOR_WELCOME_FROM_STRIPE in buyer.ts).

import { ensureUserRow } from "@/lib/auth/ensure-user";
import { refusedAs, tutorPlanRefused, type RefusedAs } from "./buyer";
import { affiliateDeps } from "./server";
import { activateAffiliateTutor } from "./service";

/** Seconds between the page's own checks, and how many it makes before it says that no plan has come. */
export const CHECK_SECONDS = 5;
export const CHECKS = 12;

export type TutorWelcome =
  /** The plan is on: straight to the tutor portal. */
  | { state: "open" }
  | { state: "refused"; as: RefusedAs; email: string }
  /** Back from Stripe a moment ago, and its confirmation has not come. */
  | { state: "confirming" }
  /** No plan: a minute after Stripe, or for someone who did not come from there. */
  | { state: "late"; email: string }
  | { state: "missing" };

export async function tutorWelcome(
  clerkId: string,
  { fromStripe, checks }: { fromStripe: boolean; checks: number }
): Promise<TutorWelcome> {
  // A brand-new account has no record yet; the tutor plan starts from one.
  await ensureUserRow(clerkId);
  const result = await activateAffiliateTutor(affiliateDeps, { clerkId });
  if (result.ok) return { state: "open" };
  const account = await affiliateDeps.store.userByClerkId(clerkId);
  if (!account) return { state: "missing" };
  const { role, email } = account;
  if (result.reason === "wrong_account") return { state: "refused", as: refusedAs(role), email };
  // Back from Stripe with a plan of its own as well (bought meanwhile in another tab): the tutor plan may be paid for
  // and still on its way, so this account is never told to make another one.
  const as = fromStripe ? null : await tutorPlanRefused(clerkId, role);
  if (as) return { state: "refused", as, email };
  return fromStripe && checks < CHECKS ? { state: "confirming" } : { state: "late", email };
}
