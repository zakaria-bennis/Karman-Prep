import "server-only";
/*
 * The server's half of the parent-portal plan rule (plan-rule.ts): whether the student with this
 * Clerk id may connect a NEW parent now. Read every time, so the rule holds whatever a screen shows.
 * A plan that cannot be read says no. A parent already connected is never removed by this.
 *
 * Used by every way a new connection is made: the student's own invite and their yes to an adult
 * waiting on it (src/lib/portal/settings-actions.ts), and a parent's own link that the student
 * opens (src/app/join/student/[token]/actions.ts).
 */
import { getPlan } from "@/lib/plans/resolve";
import { planHasParentPortal } from "./plan-rule";

export async function mayConnectParent(clerkId: string): Promise<boolean> {
  try {
    return planHasParentPortal((await getPlan(clerkId)).planId);
  } catch (e) {
    console.error("[parent] plan read for a parent failed:", e instanceof Error ? e.message : e);
    return false;
  }
}
