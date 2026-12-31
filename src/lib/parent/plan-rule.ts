/*
 * Which plans come with a parent portal: Pro, Cohort and Private (founder, 2026-12-05), and Pro from an outside
 * tutor's code (founder, 2026-12-31: "at least give them the parent portal"). Free and Pro from a school do not.
 *
 * Where it holds: ONLY on the invite a student sends from Settings (/join/parent). A student on
 * another plan cannot make one (plan-gate.ts, checked in src/lib/portal/settings-actions.ts), and
 * their Settings shows it locked with Upgrade (SettingsPeople.tsx).
 *
 * Where it does NOT hold, on purpose (orchestrator, 2026-12-16: "a lock must never stop a sale"):
 * - a parent's own link (/join/student, "Send invitation link") connects a student on any
 *   plan, so the parent can then buy Private or Pro for them (src/lib/checkout/for-student.ts);
 * - a student's yes to an adult already waiting (a parent on their paid seat, or someone who opened
 *   an invite made while the student was on a plan with a parent portal).
 * Whether a parent of a student on Free, or on Pro from a school should see anything before buying is a question
 * for the founder.
 *
 * Only NEW connections are refused (orchestrator's answer, 2026-12-16): a parent already connected
 * to a student who is now on Free, a tutor's code that ended included, or on Pro from a school stays connected and keeps their view, and the student
 * still sees them in Settings and can disconnect them. Nobody loses something they have.
 * Pure, safe on the client.
 */
import type { PlanId } from "@/lib/plans/catalog";

export const PARENT_PORTAL_PLANS = [
  "pro",
  "cohort",
  "private-10",
  "private-20",
] as const satisfies readonly PlanId[];

/** Whether a student on this plan may send a parent an invite from Settings. `fromTutor`: their Pro comes from an
 *  outside tutor's code (proFromTutor, plans/plan-data.ts). */
export function planHasParentPortal(
  planId: PlanId | null | undefined,
  fromTutor: boolean = false
): boolean {
  return fromTutor || (PARENT_PORTAL_PLANS as readonly string[]).includes(planId ?? "");
}

/** Said when a student on another plan asks to make a parent's invite. */
export const PARENT_PLAN_PROBLEM = "A parent portal comes with Pro, Cohort and Private.";
