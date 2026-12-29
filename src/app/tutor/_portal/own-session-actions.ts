"use server";

// An outside tutor's own sessions (OwnSession.tsx, Schedule.tsx): set, moved and canceled. Each one's status is
// written by POST /api/tutor/status. Each action reads the tutor again and touches only their own sessions
// with students on their code (src/lib/tutor-portal/own-sessions.ts).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { readSatDates } from "@/lib/student/sat-dates";
import { clerkIdOf, tutorWriter } from "@/lib/tutor-portal/access";
import { codeStudent } from "@/lib/tutor-portal/code-student";
import { calendarSoon } from "@/lib/tutor-calendar/connection";
import { addOwnSessions, cancelOwnSession, ownSessionById } from "@/lib/tutor-portal/own-sessions";
import { moveOwnSessions } from "@/lib/tutor-portal/own-session-move";
import { weeksUntil } from "@/lib/tutor-portal/own-session-days";
import type { Done } from "./actions";

const DAY = 86_400_000;
const addInput = z.object({
  studentClerkId: z.string().min(1).max(64),
  start: z.string().datetime(),
  minutes: z.number().int().min(15).max(240),
  weekly: z.boolean(),
});
const one = z.object({ sessionId: z.string().uuid() });
const moveInput = one.extend({
  /** When the page showed it, so a session changed on another tab is not moved from a time nobody saw. */
  from: z.string().datetime(),
  start: z.string().datetime(),
  /** The weeks after it too. */
  following: z.boolean(),
});

/** Sets a session, or one a week until their SAT. Answers how many. */
export async function actionAddOwnSession(raw: z.infer<typeof addInput>): Promise<Done<number>> {
  const parsed = addInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Pick a day and a time." };
  const { studentClerkId, start, minutes, weekly } = parsed.data;
  const now = Date.now();
  // one already held can be added too, so its status can be written
  if (Date.parse(start) < now - 14 * DAY || Date.parse(start) > now + 365 * DAY)
    return { ok: false, error: "Pick a day from the last two weeks on." };
  const who = await codeStudent(studentClerkId);
  if (typeof who === "string") return { ok: false, error: who };
  const sat = weekly ? await readSatDates(who.studentUserId, now).catch(() => null) : null;
  const weeks = weekly ? weeksUntil(start, sat?.chosen[0] ?? null) : 1;
  const added = await addOwnSessions(who.caller, who.studentUserId, { start, minutes }, weeks);
  if (added === null) return { ok: false, error: "It wasn't saved. Try again." };
  if (added === 0) return { ok: false, error: "You already have a session then." };
  calendarSoon(who.caller.userId);
  revalidatePath("/tutor");
  return { ok: true, value: added };
}

const NOT_MOVED = {
  changed: "This session has changed. Close this and look at your Schedule again.",
  clash: "They already have a session with you then. Pick another time.",
  failed: "It wasn't moved. Try again.",
};

/** Moves a session still ahead, or it and the same session in the weeks after. All of them or none.
 *  `zoomLate`: its own Zoom meeting still says the old time. */
export async function actionMoveOwnSession(
  raw: z.infer<typeof moveInput>
): Promise<Done<{ moved: number; zoomLate: boolean }>> {
  const parsed = moveInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Pick a day and a time." };
  const { sessionId, from, start, following } = parsed.data;
  const now = Date.now();
  const to = Date.parse(start);
  if (to <= now) return { ok: false, error: "That time has passed. Pick a later one." };
  if (to > now + 365 * DAY) return { ok: false, error: "Pick a day within a year." };
  if (to === Date.parse(from)) return { ok: false, error: "It is at that time already." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const session = await ownSessionById(caller.userId, sessionId);
  if (!session) return { ok: false, error: "That session wasn't found." };
  if (session.sent || Date.parse(session.start) <= now)
    return { ok: false, error: "This session was already held." };
  if (Date.parse(session.start) !== Date.parse(from))
    return { ok: false, error: NOT_MOVED.changed };
  const clerkId = await clerkIdOf(session.studentId);
  const who = clerkId ? await codeStudent(clerkId) : "That student wasn't found.";
  if (typeof who === "string") return { ok: false, error: who };
  const done = await moveOwnSessions(caller, session, start, following);
  if (typeof done === "string") return { ok: false, error: NOT_MOVED[done] };
  calendarSoon(caller.userId);
  revalidatePath("/tutor");
  return { ok: true, value: done };
}

export async function actionCancelOwnSession(raw: z.infer<typeof one>): Promise<Done> {
  const parsed = one.safeParse(raw);
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (!parsed.success || !(await cancelOwnSession(caller.userId, parsed.data.sessionId)))
    return { ok: false, error: "That session wasn't found." };
  calendarSoon(caller.userId);
  revalidatePath("/tutor");
  return { ok: true, value: undefined };
}
