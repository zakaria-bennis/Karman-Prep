"use server";

// A student's chat pause, for the tutor who teaches them now, in a class or in Private (founder,
// 2026-12-29): why their chats with other students are paused, and the button that lets them back in.
// Outside tutors have no class chat here and are told nothing of it. Admins have the same button under
// Moderation. The rules of a pause are in src/lib/chat/standing.ts.
import { z } from "zod";
import { pauseCard, type PauseCard } from "@/lib/chat/pause";
import { liftPause, seeWarning } from "@/lib/chat/standing";
import { mayTeach, tutorCaller, tutorWriter, userIdOf } from "@/lib/tutor-portal/access";
import type { Done } from "./actions";

const NOT_YOURS = "This student isn't one of yours.";
const NOT_SAVED = "That didn't save. Try again.";
const when = z.string().datetime({ offset: true });
const clerkId = z.string().trim().min(1).max(128);

/** Writes to the standing of a student this tutor teaches now; `write` answers false when it has changed since. */
async function onMine(
  studentClerkId: string,
  write: (studentUuid: string, tutorUuid: string) => Promise<boolean>
): Promise<Done> {
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  if (caller.kind !== "staff" || !(await mayTeach(caller, studentClerkId)))
    return { ok: false, error: NOT_YOURS };
  const student = await userIdOf(studentClerkId);
  if (!student) return { ok: false, error: "That student wasn't found." };
  try {
    return (await write(student, caller.userId))
      ? { ok: true, value: undefined }
      : { ok: false, error: "This has changed since you opened the page. Reload it to see." };
  } catch (e) {
    console.error("[tutor] a student's chat standing could not be saved:", e);
    return { ok: false, error: NOT_SAVED };
  }
}

/** The pause on one of this tutor's students, or null when there is none. */
export async function actionPause(input: { clerkId: string }): Promise<Done<PauseCard | null>> {
  const parsed = z.object({ clerkId }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That student wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to see this." };
  if (caller.kind !== "staff") return { ok: true, value: null };
  if (!(await mayTeach(caller, parsed.data.clerkId))) return { ok: false, error: NOT_YOURS };
  const viewer = { userId: caller.userId, admin: caller.role === "admin" };
  return { ok: true, value: await pauseCard(parsed.data.clerkId, viewer) };
}

/** The tutor has read that this student was warned: it leaves Today, and still counts toward a pause. */
export async function actionSeeWarning(input: { clerkId: string; at: string }): Promise<Done> {
  const parsed = z.object({ clerkId, at: when }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That student wasn't found." };
  return onMine(parsed.data.clerkId, (student, me) => seeWarning(student, me, parsed.data.at));
}

/** The tutor has looked: this pause ends and the count starts again. One that began after the tutor read
 *  the page is not ended: they are asked to look again. */
export async function actionEndPause(input: { clerkId: string; pausedAt: string }): Promise<Done> {
  const parsed = z.object({ clerkId, pausedAt: when }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That student wasn't found." };
  return onMine(parsed.data.clerkId, (student, me) => liftPause(student, me, parsed.data.pausedAt));
}
