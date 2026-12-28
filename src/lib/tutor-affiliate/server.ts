// Server wiring for the tutor affiliate plan: the real stores and
// the signed-in identity. Server actions use the real Clerk id
// (never an admin's impersonation target) for every write.

import "server-only";
import { safeAuth } from "@/lib/auth/dev-auth";
import { VIEWING, viewingAs } from "@/lib/tutor-portal/viewing";
import { supabaseAffiliateStore } from "./store";
import { supabaseHomeworkStore } from "./homework-store";
import { AffiliateRefusal } from "./types";
import { planBilling, planGrants } from "./plan-bridge";
import type { HomeworkDeps } from "./homework";

export const affiliateDeps: HomeworkDeps = {
  store: supabaseAffiliateStore,
  billing: planBilling,
  grants: planGrants,
  homework: supabaseHomeworkStore,
};

export async function requireClerkId(): Promise<string> {
  const { userId } = await safeAuth();
  if (!userId) throw new AffiliateRefusal("Please sign in again.");
  return userId;
}

/** requireClerkId for the tutor's own affiliate actions (code, seats, homework, billing): an
 *  admin only viewing as a tutor would act on their own record, so it is refused with the
 *  portal's sentence. The join page's actions keep requireClerkId as it is. */
export async function requireTutorClerkId(): Promise<string> {
  const userId = await requireClerkId();
  if (await viewingAs(userId)) throw new AffiliateRefusal(VIEWING);
  return userId;
}
