import "server-only";
/* Sends the two answers in answers.ts, once the decision is saved. They have no switch: the portal says we email the
 * decision. One the provider refuses is tried again (again.ts). None throws: a decision stands whatever its email. */
import { claimLine, settingsHref } from "@/lib/portal/settings-rules";
import { isPromisePlan } from "@/lib/parent/promise";
import { getClaimPlan, getPlan } from "@/lib/plans";
import { appUrl } from "@/lib/reserve/notify";
import type { ClaimRow } from "@/lib/scholarship/schemas";
import { untypedAdmin } from "@/lib/school/db";
import { sendOnce } from "./again";
import { reportRefused, scholarshipAnswer } from "./answers";
import { one, userBy } from "./money-kit";

type User = { id: string; clerk_id: string; email: string | null; first_name: string | null };

export async function tellScholarship(claim: ClaimRow): Promise<void> {
  const status = claim.status;
  if (status === "submitted") return;
  try {
    const user = await one<User>(
      untypedAdmin()
        .from("users")
        .select("id, clerk_id, email, first_name")
        .eq("id", claim.user_id)
        .maybeSingle()
    );
    if (!user?.email) return;
    const said = claimLine(
      {
        id: claim.id,
        cohortId: claim.cohort_id,
        status,
        submittedAt: claim.submitted_at,
        reviewReason: claim.review_reason,
        refundCents: claim.refund_amount_cents,
        bonusCents: claim.bonus_amount_cents,
      },
      ""
    );
    await sendOnce({
      id: "scholarship-answer",
      // a decision undone and made again is told again
      key: `scholarship:${claim.id}:${status}:${claim.reviewed_at ?? ""}`,
      userId: user.id,
      to: user.email,
      mail: scholarshipAnswer({
        first: user.first_name,
        status,
        said,
        url: `${appUrl()}${settingsHref("scholarship")}`,
      }),
    });
  } catch (e) {
    console.error("[scholarship] the student was not told", e);
  }
}

/** Where it is sent again: the Guarantee folder, the SAT folder for a final report, else Today, whose first step
 *  takes a starting one. */
async function uploadPage(clerkId: string, kind: "before" | "after"): Promise<string> {
  const { planId } = await getPlan(clerkId);
  if (planId === "pro") return settingsHref("guarantee");
  if (kind === "after" && (isPromisePlan(planId) || (await getClaimPlan(clerkId))))
    return settingsHref("guarantee");
  return kind === "after" ? settingsHref("sat") : "/dashboard/student";
}

/** A score report marked fake. One sent with a seat is the student's who holds it; before there is an account, there is
 *  nobody to write to here. */
export async function tellReportRefused(reportId: string): Promise<void> {
  try {
    const report = await one<{
      student_clerk_id: string | null;
      reservation_id: string | null;
      kind: "before" | "after";
    }>(
      untypedAdmin()
        .from("score_reports")
        .select("student_clerk_id, reservation_id, kind")
        .eq("id", reportId)
        .maybeSingle()
    );
    const seat =
      report?.reservation_id && !report.student_clerk_id
        ? await one<{ clerk_user_id: string | null }>(
            untypedAdmin()
              .from("seat_reservations")
              .select("clerk_user_id")
              .eq("id", report.reservation_id)
              .maybeSingle()
          )
        : null;
    const student = report?.student_clerk_id ?? seat?.clerk_user_id;
    const user = student ? await userBy(student) : null;
    if (!user?.email) return;
    await sendOnce({
      id: "report-refused",
      key: `report-refused:${reportId}`,
      userId: user.id,
      to: user.email,
      mail: reportRefused({
        first: user.first_name,
        url: `${appUrl()}${await uploadPage(user.clerk_id, report!.kind)}`,
      }),
    });
  } catch (e) {
    console.error("[score-report] the student was not told", e);
  }
}
