/*
 * Server only. What a student may do with the full-length exams right now: the plan and its exam limit
 * (src/lib/exams/plan-exams.ts), and whether the test switch is on for a caller allowed to use it (an
 * admin).
 */
import { cookies } from "next/headers";
import { adminOrNull } from "@/lib/auth/admin-guard";
import { getPlan, PLAN_ENTITLEMENTS } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/server";
import type { Access } from "./list-types";

export const TEST_COOKIE = "kp-exam-test";

/** May this caller use the test switch? An admin (real role), on every copy of the site: a made-up
 *  student on this computer sees the Exams page as a real one does. */
export async function mayTest(): Promise<boolean> {
  return (await adminOrNull()) !== null;
}

/** The student's own row: its id, and the time zone kept for them. Null with no row, or when it could
 *  not be read. */
export async function accountOf(
  clerkId: string
): Promise<{ id: string; timeZone: string | null } | null> {
  const { data } = await createAdminClient()
    .from("users")
    .select("id, time_zone")
    .eq("clerk_id", clerkId)
    .maybeSingle();
  const row = data as { id: string; time_zone: string | null } | null;
  return row && { id: row.id, timeZone: row.time_zone };
}

/** The plan, its limit on numbered exams, and the test switch. A plan that cannot be read counts as
 *  Free, so the limit still holds. */
export async function examAccess(clerkId: string): Promise<Access> {
  const plan = await getPlan(clerkId).catch(() => ({
    planId: "free" as const,
    cohortOpens: undefined,
    entitlements: PLAN_ENTITLEMENTS.free,
  }));
  const switchOn = (await cookies()).get(TEST_COOKIE)?.value === "1";
  return {
    testSwitch: switchOn && (await mayTest()),
    planId: plan.planId,
    ...(plan.cohortOpens ? { cohortOpens: plan.cohortOpens } : {}),
    limit: plan.entitlements.fullLengthTestLimit,
  };
}
