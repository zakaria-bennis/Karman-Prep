import "server-only";
/*
 * The server's half of the parent-portal plan rule (plan-rule.ts): whether the student with this
 * Clerk id may make a parent's invite from Settings now. Read every time, so the rule holds whatever
 * a screen shows. A plan that cannot be read says no. A parent already connected is never removed by
 * this, and a parent's own link (/join/student) never asks it.
 */
import { proFromTutor } from "@/lib/plans/plan-data";
import { getPlan } from "@/lib/plans/resolve";
import { planHasParentPortal } from "./plan-rule";

export async function mayConnectParent(clerkId: string): Promise<boolean> {
  try {
    const plan = await getPlan(clerkId);
    return planHasParentPortal(plan.planId, proFromTutor(plan));
  } catch (e) {
    console.error("[parent] plan read for a parent failed:", e instanceof Error ? e.message : e);
    return false;
  }
}
