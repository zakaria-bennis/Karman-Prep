"use server";

// The tutor portal's server actions. Each one reads the signed-in tutor again (tutorCaller), checks
// they teach this student or class (src/lib/tutor-portal/access.ts), validates its input with Zod,
// and refuses while an admin is only viewing as the tutor.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { computePayout } from "@/lib/payouts/compute-amount";
import { sendRecapEmail } from "@/lib/integrations/resend/recap-email";
import { skill72 } from "@/lib/skills/ids72";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import {
  leadsClass,
  mayTeach,
  ownsBooking,
  tutorCaller,
  type TutorCaller,
} from "@/lib/tutor-portal/access";
import { loadStudentView } from "@/lib/tutor-portal/student";
import { loadClassView, type ClassView } from "@/lib/tutor-portal/class";
import type { StudentView } from "@/lib/tutor-portal/types";

export type Done<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const NOT_YOURS = "This student isn't one of yours.";
/** Untyped: the generated types predate tutor_homework, parent_session_notes and class_attendance. */
const db = () => createAdminClient() as unknown as SupabaseClient;

async function writer(): Promise<TutorCaller | string> {
  const caller = await tutorCaller();
  if (!caller) return "Sign in as a tutor to do that.";
  if (caller.readOnly) return "You're viewing as this tutor, so nothing can be changed.";
  return caller;
}

const clerkIdSchema = z.string().min(1).max(64);
const uuid = z.string().uuid();

// ---------------------------------------------------------------------------------------------
// Reading one student or one class

export async function actionStudentView(input: { clerkId: string }): Promise<Done<StudentView>> {
  const parsed = z.object({ clerkId: clerkIdSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That student wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to see this." };
  if (!(await mayTeach(caller, parsed.data.clerkId))) return { ok: false, error: NOT_YOURS };
  const view = await loadStudentView(caller, parsed.data.clerkId);
  return view ? { ok: true, value: view } : { ok: false, error: "That student wasn't found." };
}

export async function actionClassView(input: { cohortId: string }): Promise<Done<ClassView>> {
  const parsed = z.object({ cohortId: uuid }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That class wasn't found." };
  const caller = await tutorCaller();
  if (!caller || !(await leadsClass(caller, parsed.data.cohortId)))
    return { ok: false, error: "This class isn't one of yours." };
  const view = await loadClassView(parsed.data.cohortId);
  return view ? { ok: true, value: view } : { ok: false, error: "That class wasn't found." };
}

// ---------------------------------------------------------------------------------------------
// Homework: one of the 72 skills, for one student

const assignSchema = z.object({
  studentClerkId: clerkIdSchema,
  skillIds: z.array(z.string().min(1).max(80)).min(1).max(3),
  dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function actionAssign(input: z.infer<typeof assignSchema>): Promise<Done<number>> {
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick a skill and a due date." };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { studentClerkId, skillIds, dueOn } = parsed.data;
  const today = new Date().toISOString().slice(0, 10);
  const yearOut = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
  if (dueOn < today || dueOn > yearOut)
    return { ok: false, error: "Pick a due date from today on." };
  const skills = skillIds.map((id) => skill72(id));
  if (skills.some((s) => !s)) return { ok: false, error: "One of those skills wasn't found." };
  if (!(await mayTeach(caller, studentClerkId))) return { ok: false, error: NOT_YOURS };
  // an affiliate tutor whose plan has lapsed keeps the roster but cannot assign
  if (caller.kind === "affiliate") {
    const rights = await resolveAffiliateManagement(affiliateDeps, {
      actorClerkId: caller.clerkId,
      studentClerkId,
    });
    if (!rights.capabilities.has("assign"))
      return { ok: false, error: "Your tutor plan isn't active, so homework can't be set." };
  }
  const { data: student } = await db()
    .from("users")
    .select("id")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (!student) return { ok: false, error: NOT_YOURS };
  const { error } = await db()
    .from("tutor_homework")
    .insert(
      skills.map((s) => ({
        student_user_id: student.id as string,
        assigned_by_user_id: caller.userId,
        kind: "skill_practice",
        target_id: s!.id,
        title: s!.name,
        note: null,
        due_on: dueOn,
        status: "assigned",
      }))
    );
  if (error) return { ok: false, error: "The homework wasn't saved. Try again." };
  return { ok: true, value: skills.length };
}

const classAssignSchema = assignSchema.omit({ studentClerkId: true }).extend({ cohortId: uuid });

/** The same skill sets for every student in a class, each tracked on its own, so the class page
 *  shows who did the practice. */
export async function actionAssignClass(
  input: z.infer<typeof classAssignSchema>
): Promise<Done<number>> {
  const parsed = classAssignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pick a skill and a due date." };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { cohortId, skillIds, dueOn } = parsed.data;
  if (!(await leadsClass(caller, cohortId)))
    return { ok: false, error: "This class isn't one of yours." };
  const today = new Date().toISOString().slice(0, 10);
  if (dueOn < today) return { ok: false, error: "Pick a due date from today on." };
  const skills = skillIds.map((id) => skill72(id));
  if (skills.some((s) => !s)) return { ok: false, error: "One of those skills wasn't found." };
  const { data: members } = await db()
    .from("cohort_members")
    .select("user_id")
    .eq("cohort_id", cohortId)
    .is("left_at", null);
  const ids = ((members ?? []) as { user_id: string }[]).map((m) => m.user_id);
  if (ids.length === 0) return { ok: false, error: "Nobody is in this class yet." };
  const { error } = await db()
    .from("tutor_homework")
    .insert(
      ids.flatMap((student) =>
        skills.map((s) => ({
          student_user_id: student,
          assigned_by_user_id: caller.userId,
          kind: "skill_practice",
          target_id: s!.id,
          title: s!.name,
          note: null,
          due_on: dueOn,
          status: "assigned",
        }))
      )
    );
  if (error) return { ok: false, error: "The homework wasn't saved. Try again." };
  return { ok: true, value: skills.length };
}

export async function actionCancelHomework(input: { id: string }): Promise<Done> {
  const parsed = z.object({ id: uuid }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That homework wasn't found." };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { data: hw } = await db()
    .from("tutor_homework")
    .select("id, assigned_by_user_id, student:users!tutor_homework_student_user_id_fkey(clerk_id)")
    .eq("id", parsed.data.id)
    .maybeSingle();
  const row = hw as { assigned_by_user_id: string; student: { clerk_id: string } | null } | null;
  if (!row?.student) return { ok: false, error: "That homework wasn't found." };
  if (caller.role !== "admin" && row.assigned_by_user_id !== caller.userId)
    return { ok: false, error: "Only the tutor who set it can take it back." };
  if (!(await mayTeach(caller, row.student.clerk_id))) return { ok: false, error: NOT_YOURS };
  const { error } = await db()
    .from("tutor_homework")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("id", parsed.data.id)
    .eq("status", "assigned");
  return error
    ? { ok: false, error: "It wasn't taken back. Try again." }
    : { ok: true, value: undefined };
}

// ---------------------------------------------------------------------------------------------
// The parent's note after a Private session

const noteSchema = z.object({
  bookingId: uuid,
  body: z.string().trim().min(10).max(2000),
  nextTime: z.string().trim().max(300),
  covered: z.array(z.string().max(120)).max(12),
});

export type NoteResult = { emailed: number };

export async function actionSendNote(input: z.infer<typeof noteSchema>): Promise<Done<NoteResult>> {
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Write a sentence or two before sending." };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const booking = await ownsBooking(caller, parsed.data.bookingId);
  if (!booking) return { ok: false, error: "This session isn't one of yours." };
  if (Date.parse(booking.start) > Date.now())
    return { ok: false, error: "The note goes out once the session has begun." };
  const supa = db();
  const { data: state } = await supa
    .from("bookings")
    .select("recap_email_sent, session_id")
    .eq("id", parsed.data.bookingId)
    .maybeSingle();
  if (state?.recap_email_sent) return { ok: false, error: "This session's note already went out." };

  const { body, nextTime, covered } = parsed.data;
  const now = new Date().toISOString();
  const [student, parents, rate] = await Promise.all([
    supa.from("users").select("first_name, last_name").eq("id", booking.studentId).maybeSingle(),
    supa
      .from("parent_student_links")
      .select("parent:users!parent_student_links_parent_user_id_fkey(email)")
      .eq("student_user_id", booking.studentId),
    supa.from("users").select("hourly_rate").eq("id", caller.userId).maybeSingle(),
  ]);

  // 1. the family's notes (parent portal) and the daily report's tutor note
  const { error: noteError } = await supa
    .from("parent_session_notes")
    .insert({ student_user_id: booking.studentId, tutor_user_id: caller.userId, body });
  if (noteError) return { ok: false, error: "The note wasn't saved. Try again." };
  // one per tutor and student (tutor_notes_one_per_student): the latest note replaces it
  const { data: kept } = await supa
    .from("tutor_notes")
    .select("id")
    .eq("tutor_user_id", caller.userId)
    .eq("student_user_id", booking.studentId)
    .maybeSingle();
  if (kept)
    await supa
      .from("tutor_notes")
      .update({ body, updated_at: now })
      .eq("id", (kept as { id: string }).id);
  else
    await supa
      .from("tutor_notes")
      .insert({ tutor_user_id: caller.userId, student_user_id: booking.studentId, body });

  // 2. the session: the note is its status, and "next time" is what the next brief opens with
  const when = new Date(booking.start).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: caller.zone,
  });
  const draft = {
    date_and_time_of_session: when,
    student_performance_progress: body,
    subjects_covered_during_session: covered.join(", "),
    specific_weak_points_or_mistakes: "",
    next_steps_homework_assigned: "",
    subjects_to_cover_next_session: nextTime,
    homework_practice_before_next_session: "",
    date_and_time_of_next_session: "",
  };
  const pay = computePayout(booking.minutes, (rate.data?.hourly_rate as number | null) ?? null);
  const sessionFields = {
    status_draft: draft,
    status_draft_edited_at: now,
    recap_email_sent: true,
    recap_sent_at: now,
    tutor_hours: pay.paidHours,
  };
  await supa.from("bookings").update(sessionFields).eq("id", parsed.data.bookingId);
  if (state?.session_id)
    await supa
      .from("sessions")
      .update({ ...sessionFields, payout_status: "pending", payout_amount: pay.payoutAmount })
      .eq("id", state.session_id as string)
      .eq("recap_email_sent", false);

  // 3. the email to the parents, when email is switched on
  type Parent = { parent: { email: string | null } | { email: string | null }[] | null };
  const to = ((parents.data ?? []) as Parent[])
    .flatMap((p) => (Array.isArray(p.parent) ? p.parent : p.parent ? [p.parent] : []))
    .map((p) => p.email)
    .filter((e): e is string => !!e);
  const first = (student.data?.first_name as string | null) ?? "your student";
  let status = "skipped";
  let messageId: string | null = null;
  let errorMessage: string | null = null;
  if (to.length > 0 && process.env.RESEND_API_KEY) {
    try {
      const sent = await sendRecapEmail({
        to,
        tutorEmail: caller.email,
        subject: `${first}'s session, ${when}`,
        props: {
          sessionType: "individual",
          studentName: first,
          sessionDate: when,
          tutorName: caller.first,
          fields: draft,
        },
      });
      status = "sent";
      messageId = sent.messageId;
    } catch (e) {
      status = "failed";
      errorMessage = e instanceof Error ? e.message.slice(0, 300) : "send failed";
    }
  }
  await supa.from("status_email_log").insert({
    booking_id: parsed.data.bookingId,
    tutor_user_id: caller.userId,
    student_user_id: booking.studentId,
    recipient_emails: to,
    channels_used: ["portal", ...(status === "sent" ? ["email"] : [])],
    status,
    resend_message_id: messageId,
    error_message: errorMessage,
    sent_at: now,
  });
  return { ok: true, value: { emailed: status === "sent" ? to.length : 0 } };
}

// ---------------------------------------------------------------------------------------------
// Flags and class attendance

export async function actionAnswerFlag(input: { flagId: string }): Promise<Done> {
  const parsed = z.object({ flagId: uuid }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That flag wasn't found." };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { data } = await db()
    .from("flagged_questions")
    .select("student_id")
    .eq("id", parsed.data.flagId)
    .maybeSingle();
  const studentClerk = (data as { student_id: string } | null)?.student_id;
  if (!studentClerk || !(await mayTeach(caller, studentClerk)))
    return { ok: false, error: NOT_YOURS };
  const { error } = await db()
    .from("flagged_questions")
    .update({ resolved: true, resolved_by: caller.clerkId, resolved_at: new Date().toISOString() })
    .eq("id", parsed.data.flagId);
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}

const attendSchema = z.object({ sessionId: uuid, studentUserId: uuid, present: z.boolean() });

export async function actionMarkAttendance(input: z.infer<typeof attendSchema>): Promise<Done> {
  const parsed = attendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That class wasn't found." };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const supa = db();
  const { data: session } = await supa
    .from("sessions")
    .select("cohort_id, scheduled_start")
    .eq("id", parsed.data.sessionId)
    .maybeSingle();
  const cohortId = (session as { cohort_id: string | null } | null)?.cohort_id;
  if (!cohortId || !(await leadsClass(caller, cohortId)))
    return { ok: false, error: "This class isn't one of yours." };
  if (Date.parse((session as { scheduled_start: string }).scheduled_start) > Date.now())
    return { ok: false, error: "Attendance opens when the class begins." };
  const { data: member } = await supa
    .from("cohort_members")
    .select("user_id")
    .eq("cohort_id", cohortId)
    .eq("user_id", parsed.data.studentUserId)
    .maybeSingle();
  if (!member) return { ok: false, error: "That student isn't in this class." };
  const { error } = await supa.from("class_attendance").upsert({
    session_id: parsed.data.sessionId,
    student_user_id: parsed.data.studentUserId,
    present: parsed.data.present,
    marked_by: caller.userId,
    marked_at: new Date().toISOString(),
  });
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}

// ---------------------------------------------------------------------------------------------
// Account: the booking calendar and payouts, for a Karman tutor

export type AccountState = {
  cal: { connected: boolean; title: string | null; types: { id: number; title: string }[] };
  payouts: { account: boolean; enabled: boolean };
};

export async function actionAccount(): Promise<Done<AccountState>> {
  const caller = await tutorCaller();
  if (!caller || caller.kind !== "staff")
    return { ok: false, error: "Only Karman tutors have this." };
  const [{ getCalConnectionStatus, getValidCalAccessToken }, { listEventTypes }] =
    await Promise.all([
      import("@/lib/supabase/queries/cal-oauth"),
      import("@/lib/integrations/cal/oauth"),
    ]);
  const [cal, me] = await Promise.all([
    getCalConnectionStatus(caller.userId).catch(() => null),
    db()
      .from("users")
      .select("stripe_connect_account_id, stripe_payouts_enabled")
      .eq("id", caller.userId)
      .maybeSingle(),
  ]);
  let types: { id: number; title: string }[] = [];
  if (cal?.connected && cal.needsEventTypePick) {
    const token = await getValidCalAccessToken(caller.userId).catch(() => null);
    if (token)
      types = (await listEventTypes(token).catch(() => [])).map((e) => ({
        id: e.id,
        title: e.title,
      }));
  }
  const row = me.data as {
    stripe_connect_account_id: string | null;
    stripe_payouts_enabled: boolean | null;
  } | null;
  return {
    ok: true,
    value: {
      cal: { connected: !!cal?.connected, title: cal?.eventTypeTitle ?? null, types },
      payouts: {
        account: !!row?.stripe_connect_account_id,
        enabled: !!row?.stripe_payouts_enabled,
      },
    },
  };
}
