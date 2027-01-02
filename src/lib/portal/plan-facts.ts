import "server-only";
/* What the page is told of the student's plan (plan-word.ts), and whether a Cohort that is over had no guarantee: the
 * card after it then does not ask about one. */
import { guaranteeStays } from "@/lib/guarantee/claim-store";
import { lateBuyers } from "@/lib/guarantee/late-buyers";
import type { getClaimState } from "@/lib/plans/claim-window";
import { untypedAdmin } from "@/lib/school/db";
import type { portalPlanOf } from "./plan";
import { planFacts } from "./plan-word";

export { PLAN_END_SEEN } from "./plan-word";

export async function planFactsFor(
  ctx: Parameters<typeof planFacts>[0] & { clerkId: string },
  now: number,
  seen: unknown
) {
  const facts = planFacts(ctx, now, seen);
  if (facts.planEnd?.planId !== "cohort") return facts;
  // never fails the page: unread, the question is left out
  const late = await lateBuyers(untypedAdmin(), [ctx.clerkId], new Date(now)).catch((e) => {
    console.error("[portal] the guarantee of an ended Cohort was not read", e);
    return null;
  });
  return !late || late.has(ctx.clerkId) ? { ...facts, noGuarantee: true as const } : facts;
}

/** What a taught plan leaves behind it (plans/claim-window.ts). */
export const claimFacts = async (
  clerkId: string,
  plan: ReturnType<typeof portalPlanOf>,
  claim: Awaited<ReturnType<typeof getClaimState>> | null | undefined
) => ({
  // the Scholarship folder: on the Cohort, or bought before (no closing day yet)
  heldCohort: plan === "cohort" || Boolean(claim?.heldCohort),
  claimPlan: claim?.plan ?? null,
  guaranteeStays: plan === "practice" && (await guaranteeStays(clerkId, claim)),
});
