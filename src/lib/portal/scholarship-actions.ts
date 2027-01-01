"use server";

/*
 * Settings, Scholarship (only a class it is for): the student's own such classes and claims, read when the folder
 * opens. The upload of their official SAT score report is POST /api/scholarship. The rules and the check
 * of the report are the scholarship's own (src/lib/scholarship/).
 */
import { isScholarshipClass } from "@/lib/scholarship/class";
import { getStudentCohorts, listStudentClaims } from "@/lib/scholarship/queries";
import { viewedStudent, type Failure } from "./own-student";
import type { ScholarshipClaim } from "./settings-rules";
import { emptySchema } from "./settings-schemas";

export async function actionScholarship(
  input: unknown
): Promise<
  { ok: true; cohorts: { id: string; name: string }[]; claims: ScholarshipClaim[] } | Failure
> {
  if (!emptySchema.safeParse(input).success) return { ok: false, error: "Try that again." };
  const who = await viewedStudent();
  if (!who.ok) return who;
  try {
    const [cohorts, claims] = await Promise.all([
      getStudentCohorts(who.student.id),
      listStudentClaims(who.student.id),
    ]);
    return {
      ok: true,
      cohorts: cohorts
        .filter((c) => isScholarshipClass(c))
        .map((c) => ({ id: c.id, name: c.name })),
      claims: claims.map((k) => ({
        id: k.id,
        cohortId: k.cohort_id,
        status: k.status,
        submittedAt: k.submitted_at,
        reviewReason: k.review_reason,
        refundCents: k.refund_amount_cents,
        bonusCents: k.bonus_amount_cents,
      })),
    };
  } catch (e) {
    console.error("[scholarship] read failed:", e instanceof Error ? e.message : e);
    return { ok: false, error: "This didn't load. Try again in a moment." };
  }
}
