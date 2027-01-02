"use server";

// What a tutor records about teaching: who came to a class, a student's SAT dates, and the tutor's
// own private notes. Each action reads the tutor again, checks they teach this student or this
// class, and validates its input with Zod.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { LARGEST_CLASS } from "@/lib/scheduling/tiers";
import { createAdminClient } from "@/lib/supabase/server";
import { MAX_SAT_DATES, saveSatDates } from "@/lib/student/sat-dates";
import { keepProOpen } from "@/lib/student/keep-pro-open";
import { payClasses } from "@/lib/tutor-pay/classes";
import { mayTeach, tutorCaller, tutorWriter, userIdOf } from "@/lib/tutor-portal/access";
import { classDay, classDaySheet, type ClassDaySheet } from "@/lib/tutor-portal/class-day";
import { whyNot } from "@/lib/tutor-portal/code-student";
import type { Done } from "./actions";

const db = () => createAdminClient() as unknown as SupabaseClient;
const NOT_YOURS = "This student isn't one of yours.";
const clerkId = z.string().min(1).max(64);

const attendSchema = z.object({
  sessionId: z.string().uuid(),
  /** users.id of the students who missed it; everyone else in the class was there. */
  missed: z.array(z.string().uuid()).max(LARGEST_CLASS),
  /** Whoever they changed on the sheet. Someone else's mark may have been saved on another page since it
   *  opened, and stands. */
  changed: z.array(z.string().uuid()).max(LARGEST_CLASS).optional(),
  /** Nobody was in the class, and it was held. */
  held: z.boolean().optional(),
});

/** The whole class at once: everyone was there but the ones named. */
export async function actionSaveAttendance(input: z.infer<typeof attendSchema>): Promise<Done> {
  const parsed = attendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That class wasn't found." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { sessionId, missed, changed, held } = parsed.data;
  const d = db();
  const day = await classDay(caller, sessionId).catch(() => "That didn't save. Try again.");
  if (typeof day === "string") return { ok: false, error: day };
  // whoever taught it and no longer leads the class takes it once; what is saved is the class's own tutor's to change
  if (!day.leads && day.held)
    return { ok: false, error: "That's saved already. Only the class's tutor now can change it." };
  const ids = day.there;
  if (missed.some((id) => !ids.includes(id)))
    return { ok: false, error: "That student isn't in this class." };
  if (held ? ids.length > 0 : ids.length === 0)
    return {
      ok: false,
      error: held
        ? "There were students in this class. Open it again to take its attendance."
        : "Nobody was in this class.",
    };
  const toMark = ids.filter((id) => !changed || changed.includes(id) || !(id in day.marks));
  const now = new Date().toISOString();
  if (toMark.length > 0) {
    const { error } = await d.from("class_attendance").upsert(
      toMark.map((id) => ({
        session_id: sessionId,
        student_user_id: id,
        present: !missed.includes(id),
        marked_by: caller.userId,
        // marked before the day their seat now carries: that day shows they had a seat then, so it stays
        marked_at: day.keep[id] ?? now,
      })),
      // marks the class's tutor made at the same moment stand
      { ignoreDuplicates: !day.leads }
    );
    if (error) return { ok: false, error: "That didn't save. Try again." };
  }
  // the class itself says it was held, once, whoever was in it
  const { error } = await d
    .from("sessions")
    .update({ held_at: now, held_by: caller.userId })
    .eq("id", sessionId)
    .is("held_at", null);
  if (error) return { ok: false, error: "That didn't save. Try again." };
  // a class that is over is paid now; the hourly job pays one marked before its end, or when this fails
  if (Date.parse(day.end) <= Date.now())
    await payClasses([sessionId]).catch((e: unknown) =>
      console.error("[tutor portal] the class's pay waits for the hourly job:", e)
    );
  return { ok: true, value: undefined };
}

/** The attendance sheet of one class held: who was in it on its day, and who was marked. */
export async function actionClassDay(input: { sessionId: string }): Promise<Done<ClassDaySheet>> {
  const parsed = z.object({ sessionId: z.string().uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That class wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to do that." };
  try {
    const day = await classDay(caller, parsed.data.sessionId);
    return typeof day === "string"
      ? { ok: false, error: day }
      : { ok: true, value: await classDaySheet(day) };
  } catch {
    return { ok: false, error: "That didn't load. Try again." };
  }
}

const datesSchema = z.object({
  studentClerkId: clerkId,
  dates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(MAX_SAT_DATES),
});

/** The full list of SAT dates a student holds, changed by their tutor. The student's own rules hold
 *  (src/lib/student/sat-dates.ts), and each row keeps which tutor added or removed it. */
export async function actionSaveStudentDates(
  input: z.infer<typeof datesSchema>
): Promise<Done<{ chosen: string[]; next: string | null }>> {
  const parsed = datesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick dates from the list." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const no = await whyNot(caller, parsed.data.studentClerkId);
  if (no) return { ok: false, error: no };
  const saved = await saveSatDates(
    parsed.data.studentClerkId,
    parsed.data.dates,
    Date.now(),
    caller.userId
  );
  if (saved.ok) return { ok: true, value: { chosen: saved.chosen, next: saved.next } };
  return {
    ok: false,
    error:
      saved.why === "invalid" && saved.problem
        ? saved.problem
        : saved.why === "passed"
          ? "That date has passed. Pick another."
          : saved.why === "many"
            ? `Pick up to ${MAX_SAT_DATES} dates.`
            : "That didn't save. Try again.",
  };
}

const keepSchema = z.object({
  studentClerkId: clerkId,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** Keeps Pro open until the SAT date the student has now, which moved more than once: the student's own
 *  Karman tutor agrees to it, or an admin. An outside tutor does not. */
export async function actionKeepPro(input: z.infer<typeof keepSchema>): Promise<Done> {
  const parsed = keepSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That date wasn't found." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { studentClerkId, date } = parsed.data;
  if (caller.role === "affiliate_tutor" || !(await mayTeach(caller, studentClerkId)))
    return { ok: false, error: NOT_YOURS };
  const kept = await keepProOpen({ clerkId: studentClerkId, date, by: caller.userId });
  return kept.ok ? { ok: true, value: undefined } : kept;
}

const noteSchema = z.object({ studentClerkId: clerkId, body: z.string().max(4000) });

/** The tutor's private words on a student. Nobody else is shown them. */
export async function actionSaveNote(input: z.infer<typeof noteSchema>): Promise<Done> {
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That note is too long." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const no = await whyNot(caller, parsed.data.studentClerkId);
  if (no) return { ok: false, error: no };
  const student = await userIdOf(parsed.data.studentClerkId);
  if (!student) return { ok: false, error: NOT_YOURS };
  const { error } = await db().from("tutor_private_notes").upsert({
    tutor_user_id: caller.userId,
    student_user_id: student,
    body: parsed.data.body.trim(),
    updated_at: new Date().toISOString(),
  });
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}
