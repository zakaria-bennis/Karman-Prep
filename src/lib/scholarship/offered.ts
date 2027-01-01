// Whether a student is shown the scholarship (server only): they are in a class it is for, or they paid for
// a seat in one and are not placed yet. Visibility only; submitClaim (service.ts) makes its own check.
import { SCHOLARSHIP_COHORTS } from "@/lib/marketing/offer";
import { untypedAdmin } from "@/lib/school/db";
import { isScholarshipClass } from "./class";
import { getStudentCohorts } from "./queries";

/** `held`: they are on the Cohort, or bought it before (plans/claim-window.ts). It never fails the page:
 *  without the read, it is simply not shown. */
export async function scholarshipOffered(
  student: { userId: string; clerkId: string },
  held: boolean | PromiseLike<{ heldCohort: boolean } | null> | null
): Promise<boolean> {
  try {
    const holds = typeof held === "boolean" ? held : (await held)?.heldCohort;
    return holds ? await isTheirs(student) : false;
  } catch {
    return false;
  }
}

async function isTheirs(student: { userId: string; clerkId: string }): Promise<boolean> {
  const [classes, { data: seats }] = await Promise.all([
    getStudentCohorts(student.userId),
    untypedAdmin()
      .from("seat_reservations")
      .select("paid_at")
      .eq("clerk_user_id", student.clerkId)
      .in("program_id", [...SCHOLARSHIP_COHORTS])
      .in("status", ["paid", "placed"]),
  ]);
  if (classes.some((c) => isScholarshipClass(c))) return true;
  // once they are placed, the class they are in decides, not the one they paid for
  return ((seats ?? []) as { paid_at: string | null }[]).some(
    (s) => !classes.some((c) => Date.parse(c.joinedAt) >= Date.parse(s.paid_at ?? c.joinedAt))
  );
}
