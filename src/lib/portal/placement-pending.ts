import type { PlanId } from "@/lib/plans/catalog";

import { isPack } from "@/lib/bookings/rules";
import { PRIVATE_ORDER } from "@/lib/marketing/private-order-copy";
import { satLabel } from "@/lib/reserve/programs";

/** What a student without a tutor yet reads, on Homework and in Chat. */
export const MATCHING_WORDS = PRIVATE_ORDER.wait.title;

/** A Cohort seat's days, as the page reads them: when it opens, or when its class starts while that is ahead. */
export const seatFacts = (
  ctx: { cohortOpens?: { at: string | null; full?: true }; classStarts?: string },
  today: string
) => ({
  ...(ctx.cohortOpens ? { cohortOpens: ctx.cohortOpens } : {}),
  ...(ctx.classStarts && ctx.classStarts >= today ? { classStarts: ctx.classStarts } : {}),
});

/** Under it on Homework, for a Cohort student: when their class starts (`day`, null while it is not known), who
 *  tells them, and what to do meanwhile. */
export const waitingLines = (day: string | null | undefined): string[] => [
  ...(day ? [`Your class starts the week of ${satLabel(day)}.`] : []),
  "We'll email you when your tutor is set. Until then, this plan is yours to follow.",
];

/** In Chat, for someone who has paid for a tutor and has none yet. */
export const CHAT_WAITS = "Your chat opens when your tutor is set. Need us before then? Write to";

/**
 * The portal's waiting state ("Matching you with a tutor" on Homework and Schedule): a Cohort student
 * the founder has not placed in a class yet, or a Private one he has not matched with a tutor: he does it
 * after their call, and nothing does it by itself (founder, 2026-12-30). An account that onboarding once could
 * not match (placement_failure_at) waits too. It clears once they have a class or a tutor. Only a real plan
 * waits: staff who switch plan with the testing switch (site lock on) see the Homework screen itself. Pure,
 * safe anywhere.
 */
export function placementPending(input: {
  planId: PlanId;
  /** The plan is the testing switch's choice, not paid or granted. */
  fromTester?: boolean;
  placementFailureAt: string | null | undefined;
  hasTutor: boolean;
}): boolean {
  if (input.hasTutor) return false;
  const paid = input.planId === "cohort" || isPack(input.planId);
  return (paid && !input.fromTester) || Boolean(input.placementFailureAt);
}
