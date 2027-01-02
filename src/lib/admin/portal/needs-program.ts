import "server-only";
/* Today's Cohort and Private guarantee claims that wait. They are decided on the Claims page, where what the
 * family chose is recorded. */
import { countsLine } from "@/lib/guarantee/claim-words";
import { adminGuaranteeClaims } from "@/lib/guarantee/claim-store";
import { PLAN_NAMES } from "@/lib/student/plan-gate";
import { calledIn, ofProgramClaim } from "./apart";
import { facts } from "./needs-read";
import type { Need } from "./needs-types";

export async function programClaims(): Promise<Need[]> {
  const claims = await adminGuaranteeClaims();
  const called = calledIn(claims, ofProgramClaim);
  return claims
    .filter((c) => c.status === "submitted")
    .map((c) => ({
      kind: "pro",
      id: `guarantee:${c.id}`,
      title: called(c),
      detail: `${PLAN_NAMES[c.plan]}, ${c.startScore} to ${c.finalScore}`,
      at: c.sentAt,
      claimId: c.id,
      program: true,
      facts: facts([
        ["Started at", c.startScore],
        ["Finished at", c.finalScore],
        ["On the report", c.finalScore === c.finalRead ? null : (c.finalRead ?? "Not read")],
        ["Target", c.target],
        ["Counted", countsLine(c)],
      ]),
      page: "/admin/claims?tab=pro",
    }));
}
