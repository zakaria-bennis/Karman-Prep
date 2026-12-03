import type { PlanId } from "@/lib/plans/catalog";

/**
 * The portal's waiting state ("Matching you with a tutor" on Homework and Schedule): a Cohort student
 * the founder has not placed in a class yet (nothing places one by itself), or a student onboarding
 * could not match with a tutor (placement_failure_at, the admin is told). It clears once they have a
 * class or a tutor. Pure, safe anywhere.
 */
export function placementPending(input: {
  planId: PlanId;
  placementFailureAt: string | null | undefined;
  hasTutor: boolean;
}): boolean {
  if (input.hasTutor) return false;
  return input.planId === "cohort" || Boolean(input.placementFailureAt);
}
