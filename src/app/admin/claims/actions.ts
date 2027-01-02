"use server";

// The two verdicts given on the Claims page, each written in the founder's log once it has gone through. The acts
// themselves, with their own checks of the input and the admin role, are the stores' (lib/score-reports,
// lib/pro-guarantee); Today's own presses are logged by today-actions.ts.
import { requireAdmin } from "@/lib/auth/admin-guard";
import { logAbout } from "@/lib/admin/portal/act-log";
import { adb } from "@/lib/admin/portal/db";
import { actionDecideProClaim } from "@/lib/pro-guarantee/actions";
import { decisionSchema } from "@/lib/pro-guarantee/rules";
import { actionReviewReport } from "@/lib/score-reports/actions";

/** Whose claim or report it is; empty when it cannot be read, or nobody has an account yet. */
async function studentOf(table: "score_reports" | "pro_guarantee_claims", id: string) {
  const { data } = await adb().from(table).select("student_clerk_id").eq("id", id).maybeSingle();
  return { clerk: (data as { student_clerk_id: string | null } | null)?.student_clerk_id ?? "" };
}

/** The verdict stands whatever happens to its line. */
async function keep(line: () => Promise<void>) {
  try {
    await line();
  } catch (err) {
    console.error("[admin/claims] could not log", err instanceof Error ? err.message : err);
  }
}

export async function reviewReport(input: {
  id: string;
  verdict: "real" | "fake";
  shownTotal: number | null;
}): Promise<Awaited<ReturnType<typeof actionReviewReport>>> {
  const r = await actionReviewReport(input);
  if (r.ok)
    await keep(async () =>
      logAbout(
        await requireAdmin(),
        "score report checked",
        await studentOf("score_reports", input.id),
        (name) => `Marked the score report of ${name} ${input.verdict}`
      )
    );
  return r;
}

export async function decideProClaim(
  input: unknown
): Promise<Awaited<ReturnType<typeof actionDecideProClaim>>> {
  const r = await actionDecideProClaim(input);
  const v = decisionSchema.safeParse(input);
  if (r.ok && v.success)
    await keep(async () =>
      logAbout(
        await requireAdmin(),
        "pro claim decided",
        await studentOf("pro_guarantee_claims", v.data.id),
        (name) =>
          v.data.decision === "paid"
            ? `Approved the Pro claim of ${name}`
            : `Refused the Pro claim of ${name}. Why: ${v.data.reason ?? ""}`
      )
    );
  return r;
}
