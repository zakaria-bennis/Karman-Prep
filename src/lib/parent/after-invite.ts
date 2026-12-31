import "server-only";
/* Where a student goes once they have answered a parent's invite: the free test is for someone new. A student with a
 * plan, or one who has finished any practice, goes to their own portal. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPlan } from "@/lib/plans/resolve";
import { createAdminClient } from "@/lib/supabase/server";
import { STUDENT_INVITE_NEXT } from "./student-invite-model";

export const STUDENT_PORTAL = "/dashboard/student";

export async function afterInvite(clerkId: string): Promise<string> {
  const db = createAdminClient() as unknown as SupabaseClient;
  const [planned, practiced] = await Promise.all([
    getPlan(clerkId).then((plan) => plan.planId !== "free"),
    db
      .from("quiz_runs")
      .select("id", { count: "exact", head: true })
      .eq("student_id", clerkId)
      .not("completed_at", "is", null)
      .then(({ count, error }) => {
        if (error) throw new Error(error.message);
        return (count ?? 0) > 0;
      }),
  ]).catch((error: unknown) => {
    // unread: the portal is right for everyone, and offers the free test itself
    console.error("[parent] where to after an invite", error);
    return [true, true];
  });
  return planned || practiced ? STUDENT_PORTAL : STUDENT_INVITE_NEXT;
}
