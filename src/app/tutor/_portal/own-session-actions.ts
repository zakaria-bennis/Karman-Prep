"use server";

// An outside tutor's own sessions (AddSession.tsx, Schedule.tsx): set, canceled, and each one's status
// written once from Zoom's transcript. Each action reads the tutor again and touches only their own sessions
// with students on their code (src/lib/tutor-portal/own-sessions.ts).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { readSatDates } from "@/lib/student/sat-dates";
import { tutorWriter } from "@/lib/tutor-portal/access";
import { codeStudent } from "@/lib/tutor-portal/code-student";
import { addOwnSessions, cancelOwnSession } from "@/lib/tutor-portal/own-sessions";
import { weeksUntil } from "@/lib/tutor-portal/own-session-days";
import { writeOwnStatus } from "@/lib/tutor-portal/own-status";
import type { Done } from "./actions";

const DAY = 86_400_000;
const addInput = z.object({
  studentClerkId: z.string().min(1).max(64),
  start: z.string().datetime(),
  minutes: z.number().int().min(15).max(240),
  weekly: z.boolean(),
});
const one = z.object({ sessionId: z.string().uuid() });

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
  revalidatePath("/tutor");
  return { ok: true, value: added };
}

export async function actionCancelOwnSession(raw: z.infer<typeof one>): Promise<Done> {
  const parsed = one.safeParse(raw);
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (!parsed.success || !(await cancelOwnSession(caller.userId, parsed.data.sessionId)))
    return { ok: false, error: "That session wasn't found." };
  revalidatePath("/tutor");
  return { ok: true, value: undefined };
}

/** The session's status from Zoom's transcript, written the first time it is asked for. Null: no
 *  transcript yet, so the draft stands. */
export async function actionOwnStatus(raw: z.infer<typeof one>): Promise<Done<string | null>> {
  const parsed = one.safeParse(raw);
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (!parsed.success || caller.kind !== "affiliate") return { ok: true, value: null };
  return { ok: true, value: await writeOwnStatus(caller, parsed.data.sessionId).catch(() => null) };
}
