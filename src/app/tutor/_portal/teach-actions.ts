"use server";

// What a tutor reads and records about teaching: who came to a class by Zoom, a student's SAT dates, and the tutor's
// own private notes. Each action reads the tutor again, checks they teach this student or this
// class, and validates its input with Zod.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { MAX_SAT_DATES, saveSatDates } from "@/lib/student/sat-dates";
import { keepProOpen } from "@/lib/student/keep-pro-open";
import { mayTeach, tutorCaller, tutorWriter, userIdOf } from "@/lib/tutor-portal/access";
import { classDay, type ClassDaySheet } from "@/lib/tutor-portal/class-day";
import { whyNot } from "@/lib/tutor-portal/code-student";
import type { Done } from "./actions";

const db = () => createAdminClient() as unknown as SupabaseClient;
const NOT_YOURS = "This student isn't one of yours.";
const clerkId = z.string().min(1).max(64);

/** One class on its day: who was in it, and what Zoom recorded of them. */
export async function actionClassDay(input: { sessionId: string }): Promise<Done<ClassDaySheet>> {
  const parsed = z.object({ sessionId: z.string().uuid() }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That class wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to do that." };
  try {
    const day = await classDay(caller, parsed.data.sessionId);
    return typeof day === "string" ? { ok: false, error: day } : { ok: true, value: day };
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
