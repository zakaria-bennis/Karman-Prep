/*
 * What Today says once when a plan is over (founder, 2026-12-30): one line after Pro, one card after a Cohort,
 * each put away with a press. Pure, safe on the client and the server.
 */
import { centralDay } from "@/lib/dates/test-day";

/** Which one the student has put away, among their saved choices (student_settings.prefs). */
export const PLAN_END_SEEN = "planEndSeen";
/** Said this long after the day it ended, not to someone who comes back a year later. */
export const SAID_FOR_DAYS = 60;

/** The last plan the student paid for that has ended, with the moment it did. */
export interface EndedPlan {
  planId: "pro" | "cohort";
  at: string;
}

export interface PlanEndWord {
  planId: EndedPlan["planId"];
  /** YYYY-MM-DD, Central. */
  day: string;
  /** What putting it away keeps. */
  key: string;
}

export function planEndToSay(
  ended: EndedPlan | undefined,
  now: number,
  seen: unknown
): PlanEndWord | null {
  if (!ended) return null;
  const at = Date.parse(ended.at);
  if (!(at <= now) || now - at > SAID_FOR_DAYS * 864e5) return null;
  const day = centralDay(at);
  const key = `${ended.planId}:${day}`;
  return seen === key ? null : { planId: ended.planId, day, key };
}

/** What the page is told of the student's plan beside its name. */
export const planFacts = <Opens>(
  ctx: { cohortOpens?: Opens; hadPlan?: true; proOverdue?: true; ended?: EndedPlan },
  now: number,
  seen: unknown
) => {
  const planEnd = planEndToSay(ctx.ended, now, seen);
  return {
    ...(ctx.cohortOpens ? { cohortOpens: ctx.cohortOpens } : {}),
    ...(ctx.hadPlan ? { hadPlan: ctx.hadPlan } : {}),
    ...(ctx.proOverdue ? { proOverdue: ctx.proOverdue } : {}),
    ...(planEnd ? { planEnd } : {}),
  };
};
