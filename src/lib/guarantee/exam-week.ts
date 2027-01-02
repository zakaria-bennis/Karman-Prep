import "server-only";
/*
 * The weekly full-length exam on a Cohort or Private student's Today: the same week, from the same records, as
 * their Guarantee page counts (facts.ts). It runs from the first class or session, never Sunday to Saturday: Today
 * said "Done" for a week the guarantee had none in.
 */
import { centralDay } from "@/lib/dates/test-day";
import { examDone, isPromisePlan } from "@/lib/parent/promise";
import { getClaimPurchases } from "@/lib/plans";
import type { ClaimPurchase } from "@/lib/plans/claim-window";
import { requestPlanSource } from "@/lib/plans/request-source";
import { untypedAdmin } from "@/lib/school/db";
import { weekCounts } from "./facts";

/** The program that runs on `today`, with the SAT of the one before it: what came by then is that one's. */
export function runningProgram(
  bought: readonly ClaimPurchase[],
  plan: ClaimPurchase["plan"],
  today: string
) {
  const now = bought.find((p) => p.plan === plan && (p.satDay ?? "9999") >= today);
  if (!now) return null;
  const before = bought.flatMap((p) => (p.satDay && p.satDay < today ? [p.satDay] : []));
  return { ...now, after: before.sort().at(-1) ?? null };
}

/** Whether this week's is done. Null for a plan without a weekly exam, and while no week of it runs. */
export async function examDoneOf(
  student: { id: string; clerkId: string },
  planId: string,
  nowMs: number
): Promise<boolean | null> {
  if (!isPromisePlan(planId)) return null;
  const now = new Date(nowMs);
  const bought = await getClaimPurchases(student.clerkId, requestPlanSource(), now);
  const counts = await weekCounts(
    untypedAdmin(),
    student,
    planId,
    nowMs,
    runningProgram(bought, planId, centralDay(now))
  );
  return examDone(counts, planId === "cohort");
}
