"use server";

// What a tutor records about teaching: who came to a class, a student's SAT dates, and the tutor's
// own private notes. Each action reads the tutor again, checks they teach this student or lead this
// class, and validates its input with Zod.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { LARGEST_CLASS } from "@/lib/scheduling/tiers";
import { createAdminClient } from "@/lib/supabase/server";
import { MAX_SAT_DATES, saveSatDates } from "@/lib/student/sat-dates";
import { keepProOpen } from "@/lib/student/keep-pro-open";
import { payClasses } from "@/lib/tutor-pay/classes";
import { leadsClass, mayTeach, tutorWriter, userIdOf } from "@/lib/tutor-portal/access";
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
});

/** The whole class at once: everyone was there but the ones named. */
export async function actionSaveAttendance(input: z.infer<typeof attendSchema>): Promise<Done> {
  const parsed = attendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That class wasn't found." };
  const caller = await tutorWriter();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { sessionId, missed, changed } = parsed.data;
  const d = db();
  const { data } = await d
    .from("sessions")
    .select("cohort_id, scheduled_start, scheduled_end, status")
    .eq("id", sessionId)
    .maybeSingle();
  const session = data as {
    cohort_id: string | null;
    scheduled_start: string;
    scheduled_end: string;
    status: string;
  } | null;
  if (!session?.cohort_id || !(await leadsClass(caller, session.cohort_id)))
    return { ok: false, error: "This class isn't one of yours." };
  if (session.status === "cancelled") return { ok: false, error: "This class was canceled." };
  if (Date.parse(session.scheduled_start) > Date.now())
    return { ok: false, error: "Attendance opens when the class begins." };
  const [{ data: members, error: unread }, { data: marks, error: unmarked }] = await Promise.all([
    d
      .from("cohort_members")
      .select("user_id, joined_at")
      .eq("cohort_id", session.cohort_id)
      .is("left_at", null),
    d.from("class_attendance").select("student_user_id").eq("session_id", sessionId),
  ]);
  if (unread || unmarked) return { ok: false, error: "That didn't save. Try again." };
  const all = (members ?? []) as { user_id: string; joined_at: string }[];
  const ids = all.map((m) => m.user_id);
  if (ids.length === 0) return { ok: false, error: "Nobody is in this class yet." };
  if (missed.some((id) => !ids.includes(id)))
    return { ok: false, error: "That student isn't in this class." };
  // whoever joined after this class was held was neither here nor missing
  const was = new Set((marks ?? []).map((m) => (m as { student_user_id: string }).student_user_id));
  const end = Date.parse(session.scheduled_end);
  const there = all.filter((m) => was.has(m.user_id) || Date.parse(m.joined_at) <= end);
  if (there.length === 0) return { ok: false, error: "Nobody was in this class yet." };
  const toMark = there.filter(
    (m) => !changed || changed.includes(m.user_id) || !was.has(m.user_id)
  );
  const now = new Date().toISOString();
  const { error } = await d.from("class_attendance").upsert(
    toMark.map(({ user_id: id }) => ({
      session_id: sessionId,
      student_user_id: id,
      present: !missed.includes(id),
      marked_by: caller.userId,
      marked_at: now,
    }))
  );
  if (error) return { ok: false, error: "That didn't save. Try again." };
  // a class that is over is paid now; the hourly job pays one marked before its end, or when this fails
  if (Date.parse(session.scheduled_end) <= Date.now())
    await payClasses([sessionId]).catch((e: unknown) =>
      console.error("[tutor portal] the class's pay waits for the hourly job:", e)
    );
  return { ok: true, value: undefined };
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
