import type { PlanId } from "@/lib/plans/catalog";

/** What a student without a tutor yet reads, on Homework and in Chat. */
export const MATCHING_WORDS = "Matching you with a tutor";

/**
 * The portal's waiting state ("Matching you with a tutor" on Homework and Schedule): a Cohort student
 * the founder has not placed in a class yet (nothing places one by itself), or a student onboarding
 * could not match with a tutor (placement_failure_at, the admin is told). It clears once they have a
 * class or a tutor. Only a real Cohort plan waits: staff who switch to Cohort with the testing
 * switch (site lock on) see the Homework screen itself. Pure, safe anywhere.
 */
export function placementPending(input: {
  planId: PlanId;
  /** The plan is the testing switch's choice, not paid or granted. */
  fromTester?: boolean;
  placementFailureAt: string | null | undefined;
  hasTutor: boolean;
}): boolean {
  if (input.hasTutor) return false;
  return (input.planId === "cohort" && !input.fromTester) || Boolean(input.placementFailureAt);
}
