/*
 * Which plans come with a parent portal (founder, 2026-12-05: "for practice students, they're not
 * able to invite a parent ... The only people who have a parent portal are the pro students, as
 * well as cohorts and private"). Free, Practice and a school's Practice plan do not.
 *
 * Where it holds: a student on another plan cannot make a parent's invite or say yes to an adult
 * waiting on one (src/lib/portal/settings-actions.ts, on the server), and their Settings shows the
 * invite locked (SettingsPeople.tsx). A parent already connected stays connected and listed, so
 * the student can always see and disconnect them.
 *
 * Not decided here, waiting on the founder: what a parent already connected sees once the student
 * is on Free or Practice, and the parent's own link to a student (/join/student, the plan-finder's
 * "Send the link to my student"), which connects a student who is still on Free.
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
