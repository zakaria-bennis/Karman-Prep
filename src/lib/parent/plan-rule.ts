/*
 * Which plans come with a parent portal (founder, 2026-12-05: "for practice students, they're not
 * able to invite a parent ... The only people who have a parent portal are the pro students, as
 * well as cohorts and private"). Free, Practice and a school's Practice plan do not.
 *
 * Where it holds, on the server (plan-gate.ts): a student on another plan cannot make a parent's
 * invite, say yes to an adult waiting on one (src/lib/portal/settings-actions.ts), or connect
 * through a parent's own link (src/app/join/student/[token]). Their Settings shows the invite
 * locked with Upgrade (SettingsPeople.tsx), and the parent's link shows PARENT_PLAN_WORDS.
 *
 * Only NEW connections are refused (orchestrator's answer, 2026-12-16): a parent already connected
 * to a student who is now on Free or Practice stays connected and keeps their view, and the student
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

/** Whether a student on this plan may invite a parent and connect one. */
export function planHasParentPortal(planId: PlanId | null | undefined): boolean {
  return (PARENT_PORTAL_PLANS as readonly string[]).includes(planId ?? "");
}

/** Said when a student on another plan asks to invite or connect a parent. */
export const PARENT_PLAN_PROBLEM = "A parent portal comes with Pro, Cohort and Private.";

/** A student on Free or Practice opens their parent's own link: calm, nothing is wrong. */
export const PARENT_PLAN_WORDS = {
  title: "A parent portal comes with Pro",
  say: (parent: string) =>
    `${parent} can follow your progress once you're on Pro, Cohort or Private. Your free test is ready now.`,
  go: "Go to your free test",
} as const;
