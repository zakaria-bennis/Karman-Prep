/*
 * What Today says once when a plan is over (founder, 2026-12-30): one line after Pro, one card after a Cohort,
 * each put away with a press. Pure, safe on the client and the server.
 */
import { centralDay } from "@/lib/dates/test-day";
import { schoolProDay } from "@/lib/school/ending";

/** Which one the student has put away, among their saved choices (student_settings.prefs). */
export const PLAN_END_SEEN = "planEndSeen";
/** Said this long after the day it ended, not to someone who comes back a year later. */
export const SAID_FOR_DAYS = 60;

/** The last plan the student had that has ended, with the moment it did: one they paid for, or the Pro that came with
 *  a school's class or an outside tutor's code. */
export interface EndedPlan {
  planId: "pro" | "cohort" | "school" | "tutor";
  at: string;
  /** Their seat in a school's class was taken back: they were removed, or the class or the school closed. */
  left?: true;
}

export interface PlanEndWord {
  planId: EndedPlan["planId"];
  /** YYYY-MM-DD, Central. */
  day: string;
  /** See EndedPlan. */
  left?: true;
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
  const day = ended.planId === "school" ? schoolProDay(ended.at) : centralDay(at);
  const key = `${ended.planId}:${day}`;
  if (seen === key) return null;
  return { planId: ended.planId, day, ...(ended.left ? { left: ended.left } : {}), key };
}

/** What the page is told of the student's plan beside its name and a seat's days (seatFacts). */
export const planFacts = (
  ctx: { hadPlan?: true; proOverdue?: true; proFromTutor?: true; ended?: EndedPlan },
  now: number,
  seen: unknown
) => {
  const planEnd = planEndToSay(ctx.ended, now, seen);
  return {
    ...(ctx.hadPlan ? { hadPlan: ctx.hadPlan } : {}),
    ...(ctx.proOverdue ? { proOverdue: ctx.proOverdue } : {}),
    ...(ctx.proFromTutor ? { proFromTutor: ctx.proFromTutor } : {}),
    ...(planEnd ? { planEnd } : {}),
  };
};
