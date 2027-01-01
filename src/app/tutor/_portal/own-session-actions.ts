"use server";

// An outside tutor's own sessions (OwnSession.tsx, Schedule.tsx): set, moved and canceled. Each one's status is
// written by POST /api/tutor/status. No session may overlap another the tutor teaches: a page asks as soon as a
// time is picked (actionOwnSessionFits), and the database asks again as it is saved. Each action reads the tutor again and touches only their own sessions
// with students on their code (src/lib/tutor-portal/own-sessions.ts).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isTimeZone } from "@/lib/parent/daily-email-schedule";
import { readSatDates } from "@/lib/student/sat-dates";
import { clerkIdOf, fullNameOf, tutorWriter } from "@/lib/tutor-portal/access";
import { codeStudent } from "@/lib/tutor-portal/code-student";
import { calendarSoon } from "@/lib/tutor-calendar/connection";
import { clashLine, type Clash } from "@/lib/tutor-portal/own-session-clash";
import { weekly, weeksUntil } from "@/lib/tutor-portal/own-session-days";
import { ownMailsFor } from "@/lib/tutor-portal/own-session-mails";
import { cancelOwnSessions, moveClash, moveOwnSessions } from "@/lib/tutor-portal/own-session-move";
import { tellMoved, type Told } from "@/lib/tutor-portal/own-session-told";
import { CHANGED, NOT_FOUND, type OwnMails } from "@/lib/tutor-portal/own-session-words";
import {
  addOwnSessions,
  markOwnNoShow,
  ownSessionById,
  ownSessionClash,
} from "@/lib/tutor-portal/own-sessions";
import type { Done } from "./actions";

const DAY = 86_400_000;
/** The clock the tutor sees: a weekly session keeps its time on it, and a reason names times by it. */
const zone = z.string().refine(isTimeZone);
/** The time as it was picked, "02:30": `start` stands an hour on when the clocks skip it that night. */
const picked = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .optional();
const addInput = z.object({
  studentClerkId: z.string().min(1).max(64),
  start: z.string().datetime(),
  picked,
  minutes: z.number().int().min(15).max(240),
  weekly: z.boolean(),
  zone,
});
const one = z.object({ sessionId: z.string().uuid() });
const moveInput = one.extend({
  /** When the page showed it, so a session changed on another tab is not moved from a time nobody saw. */
  from: z.string().datetime(),
  start: z.string().datetime(),
  picked,
  /** The weeks after it too. */
  following: z.boolean(),
  zone,
});
type AddInput = z.infer<typeof addInput>;
type MoveInput = z.infer<typeof moveInput>;

const NO_TIME = "Pick a day and a time.";

/** What an ask to add comes to, or why not. */
async function toAdd(raw: AddInput) {
  const parsed = addInput.safeParse(raw);
  if (!parsed.success) return NO_TIME;
  const { studentClerkId, start, picked, minutes, zone } = parsed.data;
  const now = Date.now();
  // one already held can be added too, so its status can be written
  if (Date.parse(start) < now - 14 * DAY) return "Pick a day from the last two weeks on.";
  if (Date.parse(start) > now + 365 * DAY) return "Pick a day within a year.";
  const who = await codeStudent(studentClerkId);
  if (typeof who === "string") return who;
  const sat = parsed.data.weekly
    ? await readSatDates(who.studentUserId, now).catch(() => null)
    : null;
  const weeks = parsed.data.weekly ? weeksUntil(start, sat?.chosen[0] ?? null) : 1;
  const tutor = { ...who.caller, zone };
  return { tutor, studentUserId: who.studentUserId, start, picked, minutes, weeks };
}

/** What an ask to move comes to, or why not. */
async function toMove(raw: MoveInput) {
  const parsed = moveInput.safeParse(raw);
  if (!parsed.success) return NO_TIME;
  const { sessionId, from, start, picked, following, zone } = parsed.data;
  const now = Date.now();
  const to = Date.parse(start);
  if (to <= now) return "That time has passed. Pick a later one.";
  if (to > now + 365 * DAY) return "Pick a day within a year.";
  if (to === Date.parse(from)) return "The session is at that time already.";
  const caller = await tutorWriter();
  if (typeof caller === "string") return caller;
  const session = await ownSessionById(caller.userId, sessionId);
  if (!session) return NOT_FOUND;
  if (session.sent || Date.parse(session.start) <= now)
    return "This session has already started, so it can't be moved.";
  if (Date.parse(session.start) !== Date.parse(from)) return CHANGED;
  const clerkId = await clerkIdOf(session.studentId);
  const who = clerkId ? await codeStudent(clerkId) : "That student wasn't found.";
  if (typeof who === "string") return who;
  return { tutor: { ...caller, zone }, session, start, picked, following };
}

/** Why a time is taken, in the tutor's words. */
async function taken(clash: Clash, of: { start: string; tutor: { zone: string } }) {
  const who = clash.student
    ? ((await fullNameOf(clash.student).catch(() => null)) ?? "another student")
    : "a class";
  return clashLine(clash, who, { first: of.start, zone: of.tutor.zone, now: Date.now() });
}

/** Whether a session could be added or moved to this time, asked as soon as it is picked: null, or why not.
 *  Nothing is saved. */
export async function actionOwnSessionFits(
  ask: { add: AddInput } | { move: MoveInput }
): Promise<string | null> {
  if ("move" in ask) {
    const a = await toMove(ask.move);
    if (typeof a === "string") return a;
    const clash = await moveClash(a.tutor, a.session, a.start, a.following, a.picked);
    return clash && taken(clash, a);
  }
  const a = await toAdd(ask.add);
  if (typeof a === "string") return a;
  const starts = weekly(a.start, a.weeks, a.tutor.zone, a.picked);
  const clash = await ownSessionClash(a.tutor.userId, starts, a.minutes);
  return clash && taken(clash, a);
}

/** Sets a session, or one a week until their SAT, all of them or none. Answers how many. */
export async function actionAddOwnSession(raw: AddInput): Promise<Done<number>> {
  const a = await toAdd(raw);
  if (typeof a === "string") return { ok: false, error: a };
  const { start, picked, minutes } = a;
  const added = await addOwnSessions(a.tutor, a.studentUserId, { start, picked, minutes }, a.weeks);
  if (added === null) return { ok: false, error: "The session wasn't saved. Try again." };
  if (typeof added === "object") return { ok: false, error: await taken(added.clash, a) };
  calendarSoon(a.tutor.userId);
  revalidatePath("/tutor");
  return { ok: true, value: added };
}

/** Moves a session still ahead, or it and the same session in the weeks after, all of them or none.
 *  `zoomLate`: its own Zoom meeting still says the old time. `told`: who in the family got the email. */
export async function actionMoveOwnSession(
  raw: MoveInput
): Promise<Done<{ moved: number; zoomLate: boolean; told: Told }>> {
  const a = await toMove(raw);
  if (typeof a === "string") return { ok: false, error: a };
  const done = await moveOwnSessions(a.tutor, a.session, a.start, a.following, a.picked);
  if (done === "changed") return { ok: false, error: CHANGED };
  if (done === "failed") return { ok: false, error: "The session wasn't moved. Try again." };
  if ("clash" in done) return { ok: false, error: await taken(done.clash, a) };
  calendarSoon(a.tutor.userId);
  const told = await tellMoved({
    tutor: a.tutor,
    studentUserId: a.session.studentId,
    sessionIds: done.ids,
    from: a.session.start,
    to: a.start,
    minutes: a.session.minutes,
    joinUrl: a.session.join,
  });
  revalidatePath("/tutor");
  return { ok: true, value: { moved: done.ids.length, zoomLate: done.zoomLate, told } };
}

/** Whether a student's family is emailed when a session of theirs is added, moved, canceled or marked missed. */
export async function actionOwnMails(raw: { studentClerkId: string }): Promise<Done<OwnMails>> {
  const parsed = addInput.pick({ studentClerkId: true }).safeParse(raw);
  if (!parsed.success) return { ok: false, error: "That student wasn't found." };
  const who = await codeStudent(parsed.data.studentClerkId);
  if (typeof who === "string") return { ok: false, error: who };
  const mails = await ownMailsFor(who.caller.userId, who.studentUserId).catch(() => null);
  return mails ? { ok: true, value: mails } : { ok: false, error: "That couldn't be read." };
}

const cancelInput = one.extend({
  /** When the page showed it, and how many it said would go: nothing nobody saw is canceled. */
  from: z.string().datetime(),
  count: z.number().int().min(1).max(200),
  /** The weeks after it too, by the tutor's own clock. */
  following: z.boolean(),
  zone,
});

/** Cancels a session, or it and the same session in the weeks after. Answers which are off the Schedule. */
export async function actionCancelOwnSession(
  raw: z.infer<typeof cancelInput>
): Promise<Done<string[]>> {
  const parsed = cancelInput.safeParse(raw);
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (!parsed.success) return { ok: false, error: NOT_FOUND };
  const { sessionId, from, count, following, zone } = parsed.data;
  const session = await ownSessionById(caller.userId, sessionId);
  if (!session) return { ok: false, error: NOT_FOUND };
  if (Date.parse(session.start) !== Date.parse(from)) return { ok: false, error: CHANGED };
  // the weeks after one already held would take others that were held, and still owe a status
  if (following && Date.parse(session.start) <= Date.now())
    return {
      ok: false,
      error: "This session has already started. Cancel the later weeks from the next one.",
    };
  const off = await cancelOwnSessions({ ...caller, zone }, session, following, count);
  if (off === "changed") return { ok: false, error: CHANGED };
  if (off === "failed") return { ok: false, error: "That didn't cancel. Try again." };
  calendarSoon(caller.userId);
  revalidatePath("/tutor");
  return { ok: true, value: off };
}

const missedInput = one.extend({ undo: z.boolean() });

/** The student never came: no status is asked for. `undo` puts the session back as held. */
export async function actionOwnNoShow(raw: z.infer<typeof missedInput>): Promise<Done> {
  const parsed = missedInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: NOT_FOUND };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const did = await markOwnNoShow(caller.userId, parsed.data.sessionId, parsed.data.undo);
  if (did !== "saved")
    return {
      ok: false,
      error:
        did === "sent"
          ? "Its status has been sent, so it can't be marked as missed."
          : "That didn't save. Try again.",
    };
  revalidatePath("/tutor");
  return { ok: true, value: undefined };
}
