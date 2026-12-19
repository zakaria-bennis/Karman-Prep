/*
 * Server only. Whether a student may start a full-length exam right now, read from their sittings, plan
 * and (for Cohort and Private) the day's classes and sessions. The rule itself is start-rule.ts; the
 * exam list, the start page and the start all ask here (service.ts).
 */
import type { PlanId } from "@/lib/plans/catalog";
import { isPlacement } from "./placement";
import {
  FALLBACK_TIME_ZONE,
  hasSessions,
  holdWords,
  sessionHold,
  startCheck,
  weekCount,
  type StartHold,
  type WeekCount,
} from "./start-rule";
import { sessionStarts, type SittingRecord, type StudentFacts } from "./store";

/** What holds a new exam back, as the screens read it (times as text). */
export type HoldView =
  | { why: "week"; opensAt: string; say: string }
  | { why: "session"; kind: "class" | "session"; opensOn: string; say: string };

export type WeekView = { limit: number; used: number; left: number };

export const weekView = ({ limit, used, left }: WeekCount): WeekView => ({ limit, used, left });

export function holdView(hold: StartHold | null, now: Date, zone: string): HoldView | null {
  if (!hold) return null;
  const say = holdWords(hold, now, zone);
  return hold.why === "week"
    ? { why: "week", opensAt: hold.opensAt.toISOString(), say }
    : { ...hold, say };
}

/** Whether `form` may be started now: the week's count, a class or session today, the test switch. */
export async function startState(input: {
  form: number | null;
  sittings: readonly SittingRecord[];
  facts: StudentFacts;
  access: { planId: PlanId; testSwitch: boolean };
  now: Date;
}) {
  const { facts, access, now } = input;
  const zone = facts.timeZone ?? FALLBACK_TIME_ZONE;
  const week = weekCount(
    input.sittings.map((s) => s.startedAt),
    now
  );
  const placement = input.form !== null && isPlacement(input.form);
  // classes and sessions are read only where they can matter: a Cohort or Private student, with a
  // numbered exam next and the week's count not already holding it
  const session =
    hasSessions(access.planId) && facts.userId && !placement && !week.nextAt
      ? sessionHold(
          await sessionStarts(
            facts.userId,
            new Date(now.getTime() - 36 * 3_600_000),
            new Date(now.getTime() + 15 * 24 * 3_600_000)
          ),
          now,
          zone
        )
      : null;
  return { zone, week, ...startCheck({ placement, testSwitch: access.testSwitch, week, session }) };
}
