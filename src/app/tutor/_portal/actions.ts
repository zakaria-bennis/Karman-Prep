"use server";

// The tutor portal's server actions. Each one reads the signed-in tutor again (tutorCaller), checks
// they teach this student or class (src/lib/tutor-portal/access.ts), validates its input with Zod,
// and refuses while an admin is only viewing as the tutor.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { skill72 } from "@/lib/skills/ids72";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import {
  leadsClass,
  mayTeach,
  teachable,
  tutorCaller,
  type TutorCaller,
} from "@/lib/tutor-portal/access";
import { ASSIGN_MAX, assignPeople, loadAssignView } from "@/lib/tutor-portal/assign";
import type { AssignView } from "@/lib/tutor-portal/assign-view";
import { examName, examOrder, isPlacement } from "@/lib/exams/placement";
import { examsOnPlan } from "@/lib/exams/plan-exams";
import { formNumbers } from "@/lib/exams/store";
import { cannotAssign } from "@/lib/exams/tutor-pick";
import { getPlan, PLAN_ENTITLEMENTS } from "@/lib/plans";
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
  const view = await loadClassView(parsed.data.cohortId, caller.userId);
  return view ? { ok: true, value: view } : { ok: false, error: "That class wasn't found." };
}

/** The Assign screen: a class's students, or these students of the tutor's own. */
export async function actionAssignView(
  input: { cohortId: string } | { clerkIds: string[] }
): Promise<Done<AssignView>> {
  const parsed = z
    .union([
      z.object({ cohortId: uuid }),
      z.object({ clerkIds: z.array(clerkIdSchema).min(1).max(ASSIGN_MAX) }),
    ])
    .safeParse(input);
  if (!parsed.success) return { ok: false, error: "That page wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to do that." };
  if ("cohortId" in parsed.data) {
    if (!(await leadsClass(caller, parsed.data.cohortId)))
      return { ok: false, error: "This class isn't one of yours." };
    return {
      ok: true,
      value: await loadAssignView(await assignPeople({ cohortId: parsed.data.cohortId }), true),
    };
  }
  const mine = await teachable(caller, parsed.data.clerkIds);
  if (mine.length === 0) return { ok: false, error: NOT_YOURS };
  return { ok: true, value: await loadAssignView(await assignPeople({ clerkIds: mine }), false) };
}

// ---------------------------------------------------------------------------------------------
// Homework: skills from the 72, an exam, or both, for one student

/** Up to three skills, an exam (its stored form), or both: at least one of them. */
const workSchema = z
  .object({
    skillIds: z.array(z.string().min(1).max(80)).max(3),
    examForm: z.number().int().min(1).max(98).optional(),
    dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine((w) => w.skillIds.length > 0 || w.examForm !== undefined);
const assignSchema = workSchema.and(z.object({ studentClerkId: clerkIdSchema }));

const NOTHING = "Pick a skill or an exam, and a due date.";

/** The words for an exam a tutor cannot assign (src/lib/exams/tutor-pick.ts). */
const examRefusal = (why: "missing" | "taken" | "plan", form: number, first: string) =>
  why === "missing"
    ? "That exam wasn't found."
    : why === "taken"
      ? `${first} has already taken ${examName(form, true)}.`
      : `${first}'s plan doesn't include ${examName(form, true)}.`;

/** One row of tutor_homework naming an exam. The student's earlier open choice is taken back first,
 *  so a student has one chosen exam at a time. */
async function setExam(students: readonly string[], form: number, by: string, dueOn: string) {
  const now = new Date().toISOString();
  const { error: cleared } = await db()
    .from("tutor_homework")
    .update({ status: "cancelled", cancelled_at: now, updated_at: now })
    .in("student_user_id", [...students])
    .eq("status", "assigned")
    .not("exam_form", "is", null);
  if (cleared) return false;
  const { error } = await db()
    .from("tutor_homework")
    .insert(
      students.map((student) => ({
        student_user_id: student,
        assigned_by_user_id: by,
        kind: "full_length_test",
        target_id: null,
        exam_form: form,
        title: examName(form),
        note: null,
        due_on: dueOn,
        status: "assigned",
      }))
    );
  return !error;
}

/** The exams that exist, in order, and what one student has started and may start. */
async function examFacts(clerkId: string) {
  const [forms, sittings, plan] = await Promise.all([
    formNumbers().then(examOrder),
    db().from("exam_sittings").select("form").eq("student_id", clerkId),
    getPlan(clerkId).then(
      (p) => p.entitlements.fullLengthTestLimit,
      () => PLAN_ENTITLEMENTS.free.fullLengthTestLimit
    ),
  ]);
  return {
    forms,
    // a read that fails refuses the exam rather than assign one already taken
    started: sittings.error
      ? null
      : ((sittings.data ?? []) as { form: number }[]).map((x) => x.form),
    onPlan: examsOnPlan(forms, plan),
  };
}

export async function actionAssign(input: z.infer<typeof assignSchema>): Promise<Done<number>> {
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: NOTHING };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { studentClerkId, skillIds, examForm, dueOn } = parsed.data;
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
    .select("id, first_name")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (!student) return { ok: false, error: NOT_YOURS };
  if (examForm !== undefined) {
    const facts = await examFacts(studentClerkId);
    if (!facts.started) return { ok: false, error: "The exam wasn't saved. Try again." };
    const why = cannotAssign({ form: examForm, ...facts, started: facts.started });
    if (why)
      return {
        ok: false,
        error: examRefusal(why, examForm, (student.first_name as string | null) || "This student"),
      };
    if (!(await setExam([student.id as string], examForm, caller.userId, dueOn)))
      return { ok: false, error: "The exam wasn't saved. Try again." };
  }
  const exam = examForm === undefined ? 0 : 1;
  if (skills.length === 0) return { ok: true, value: exam };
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
  return { ok: true, value: skills.length + exam };
}

const classAssignSchema = workSchema.and(z.object({ cohortId: uuid }));

/** The same skill sets for every student in a class, each tracked on its own, so the class page
 *  shows who did the practice. */
export async function actionAssignClass(
  input: z.infer<typeof classAssignSchema>
): Promise<Done<number>> {
  const parsed = classAssignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: NOTHING };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { cohortId, skillIds, examForm, dueOn } = parsed.data;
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
  if (examForm !== undefined) {
    // the class takes the same exam together; a student who already took it is left out
    const forms = examOrder(await formNumbers());
    if (isPlacement(examForm) || !forms.includes(examForm))
      return { ok: false, error: "That exam wasn't found." };
    const { data: people } = await db().from("users").select("id, clerk_id").in("id", ids);
    const clerkOf = new Map(
      ((people ?? []) as { id: string; clerk_id: string }[]).map((p) => [p.clerk_id, p.id])
    );
    const { data: sat, error: unread } = await db()
      .from("exam_sittings")
      .select("student_id")
      .eq("form", examForm)
      .in("student_id", [...clerkOf.keys()]);
    if (unread) return { ok: false, error: "The exam wasn't saved. Try again." };
    const took = new Set(
      ((sat ?? []) as { student_id: string }[]).map((x) => clerkOf.get(x.student_id))
    );
    const left = ids.filter((id) => !took.has(id));
    if (left.length === 0)
      return { ok: false, error: `Everyone in this class has taken ${examName(examForm, true)}.` };
    if (!(await setExam(left, examForm, caller.userId, dueOn)))
      return { ok: false, error: "The exam wasn't saved. Try again." };
  }
  const exam = examForm === undefined ? 0 : 1;
  if (skills.length === 0) return { ok: true, value: exam };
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
  return { ok: true, value: skills.length + exam };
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
