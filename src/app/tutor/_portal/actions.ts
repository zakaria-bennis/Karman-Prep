"use server";

// The tutor portal's server actions. Each one reads the signed-in tutor again (tutorCaller), checks
// they teach this student or class (src/lib/tutor-portal/access.ts), validates its input with Zod,
// and refuses while an admin is only viewing as the tutor.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { skill72 } from "@/lib/skills/ids72";
import { skill72IdSchema } from "@/lib/play/scope-schema";
import { affiliateDeps } from "@/lib/tutor-affiliate/server";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import {
  assignable,
  leadsClass,
  teachable,
  tutorCaller,
  type TutorCaller,
} from "@/lib/tutor-portal/access";
import { assignPeople, loadAssignView } from "@/lib/tutor-portal/assign";
import { ASSIGN_MAX, type AssignView } from "@/lib/tutor-portal/assign-view";
import { whyNot } from "@/lib/tutor-portal/code-student";
import { giveHomework } from "@/lib/tutor-portal/give";
import { leftWords, PLAN_ENDED, type Given } from "@/lib/tutor-portal/give-words";
import { examName } from "@/lib/exams/placement";
import { MIXED, type MistakeCount } from "@/lib/play/mistake-homework";
import { countMistakesOf } from "@/lib/play/server/mistake-homework";
import { dayIn } from "@/lib/tutor-portal/paged";
import { loadStudentView } from "@/lib/tutor-portal/student";
import { loadClassView, type ClassView } from "@/lib/tutor-portal/class";
import type { StudentView } from "@/lib/tutor-portal/types";

export type Done<T = undefined> = { ok: true; value: T } | { ok: false; error: string };

const NOT_YOURS = "This student isn't one of yours.";
/** Untyped: the generated types predate tutor_homework and parent_session_notes. */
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
  const no = await whyNot(caller, parsed.data.clerkId);
  if (no) return { ok: false, error: no };
  const view = await loadStudentView(caller, parsed.data.clerkId);
  return view ? { ok: true, value: view } : { ok: false, error: "That student wasn't found." };
}

export async function actionClassView(input: { cohortId: string }): Promise<Done<ClassView>> {
  const parsed = z.object({ cohortId: uuid }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "That class wasn't found." };
  const caller = await tutorCaller();
  if (!caller || !(await leadsClass(caller, parsed.data.cohortId)))
    return { ok: false, error: "This class isn't one of yours." };
  const view = await loadClassView(parsed.data.cohortId, caller.userId, Date.now(), caller.zone);
  return view ? { ok: true, value: view } : { ok: false, error: "That class wasn't found." };
}

const whoSchema = z.union([
  z.object({ cohortId: uuid }),
  z.object({ clerkIds: z.array(clerkIdSchema).min(1).max(ASSIGN_MAX) }),
]);

/** The Assign screen: a class's students, or these students of the tutor's own. */
export async function actionAssignView(
  input: { cohortId: string } | { clerkIds: string[] }
): Promise<Done<AssignView>> {
  const parsed = whoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That page wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to do that." };
  if ("cohortId" in parsed.data) {
    if (!(await leadsClass(caller, parsed.data.cohortId)))
      return { ok: false, error: "This class isn't one of yours." };
    return {
      ok: true,
      value: await loadAssignView(
        caller,
        await assignPeople({ cohortId: parsed.data.cohortId }),
        true
      ),
    };
  }
  const mine = await teachable(caller, parsed.data.clerkIds);
  if (mine.length === 0)
    return { ok: false, error: (await whyNot(caller, parsed.data.clerkIds[0])) ?? NOT_YOURS };
  return {
    ok: true,
    value: await loadAssignView(caller, await assignPeople({ clerkIds: mine }), false),
  };
}

// ---------------------------------------------------------------------------------------------
// Homework: skills from the skills, an exam, a mistake set, or some of each, for one student, several or a class

/** Up to three skills, an exam (its stored form), a mistake set (its skill, or a mix): at least one of them.
 *  `send` names one press of Assign, so the same press arriving twice is given once (src/lib/tutor-portal/give.ts). */
const workSchema = z
  .object({
    skillIds: z.array(z.string().min(1).max(80)).max(3),
    examForm: z.number().int().min(1).max(98).optional(),
    mistakes: z.union([z.literal(MIXED), skill72IdSchema]).optional(),
    dueOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    send: uuid.optional(),
  })
  .refine((w) => w.skillIds.length > 0 || w.examForm !== undefined || w.mistakes !== undefined);
type Work = z.infer<typeof workSchema>;
const assignSchema = workSchema.and(z.object({ studentClerkId: clerkIdSchema }));

const NOTHING = "Pick what to assign, and a due date.";
const NOT_SAVED = "The homework wasn't saved. Try again.";

/** What is wrong with the work itself, whoever it is for; null when nothing is. */
function workProblem(caller: TutorCaller, { skillIds, dueOn }: Work): string | null {
  const yearOut = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
  if (dueOn < dayIn(caller.zone, Date.now()) || dueOn > yearOut)
    return "Pick a due date from today on.";
  return skillIds.some((id) => !skill72(id)) ? "One of those skills wasn't found." : null;
}

/** One student: all of it, or nothing and the reason. What they have already is not given again: the value is how
 *  many pieces they were given, 0 when they have it all, and `had` the ones left out (give-words.ts Left). */
export async function actionAssign(
  input: z.infer<typeof assignSchema>
): Promise<Done<number> & { had?: string[] }> {
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: NOTHING };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { studentClerkId, send, ...work } = parsed.data;
  const problem = workProblem(caller, work);
  if (problem) return { ok: false, error: problem };
  const no = await whyNot(caller, studentClerkId);
  if (no) return { ok: false, error: no };
  // an affiliate tutor whose plan has lapsed keeps the roster but cannot assign
  if (caller.kind === "affiliate") {
    const rights = await resolveAffiliateManagement(affiliateDeps, {
      actorClerkId: caller.clerkId,
      studentClerkId,
    });
    if (!rights.capabilities.has("assign")) return { ok: false, error: PLAN_ENDED };
  }
  const { data: student } = await db()
    .from("users")
    .select("id, first_name")
    .eq("clerk_id", studentClerkId)
    .maybeSingle();
  if (!student) return { ok: false, error: NOT_YOURS };
  const done = await giveHomework({
    by: caller.userId,
    to: [{ id: student.id as string, clerkId: studentClerkId }],
    work,
    send,
    whole: true,
    outside: caller.kind === "affiliate",
    zone: caller.zone,
  });
  if (!done) return { ok: false, error: NOT_SAVED };
  const first = (student.first_name as string | null) || "This student";
  const left = done.left.find((l) => l.why !== "has");
  if (left) return { ok: false, error: `${leftWords(left.why, [first], work)}.` };
  const had = done.left.flatMap((l) => l.piece ?? []);
  return { ok: true, value: Object.keys(done.got).length, ...(had.length && { had }) };
}

const manySchema = workSchema.and(
  z.object({ studentClerkIds: z.array(clerkIdSchema).min(1).max(ASSIGN_MAX) })
);

/** The same homework for several of the tutor's own students, sent once. Each one is checked now: whoever left
 *  the tutor's list since the page opened is told apart, and the others still get it. */
export async function actionAssignMany(input: z.infer<typeof manySchema>): Promise<Done<Given>> {
  const parsed = manySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: NOTHING };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { studentClerkIds, send, ...work } = parsed.data;
  const problem = workProblem(caller, work);
  if (problem) return { ok: false, error: problem };
  const asked = [...new Set(studentClerkIds)];
  const mine = await assignable(caller, asked);
  // nobody, though they are on the code: the plan has ended
  if (!mine.length && caller.kind === "affiliate" && (await teachable(caller, asked)).length)
    return { ok: false, error: PLAN_ENDED };
  const { data, error } = await db().from("users").select("id, clerk_id").in("clerk_id", mine);
  if (error) return { ok: false, error: NOT_SAVED };
  const to = ((data ?? []) as { id: string; clerk_id: string }[]).map((p) => ({
    id: p.id,
    clerkId: p.clerk_id,
  }));
  const found = new Set(to.map((p) => p.clerkId));
  const gone = asked
    .filter((clerkId) => !found.has(clerkId))
    .map((clerkId) => ({ clerkId, why: "roster" as const }));
  if (!to.length) return { ok: true, value: { given: 0, got: {}, left: gone } };
  const done = await giveHomework({
    by: caller.userId,
    to,
    work,
    send,
    outside: caller.kind === "affiliate",
    zone: caller.zone,
  });
  return done
    ? { ok: true, value: { ...done, left: [...gone, ...done.left] } }
    : { ok: false, error: NOT_SAVED };
}

const classAssignSchema = workSchema.and(z.object({ cohortId: uuid }));

/** The same homework for every student in a class, each tracked on its own, so the class page shows who did
 *  the practice. The class takes the same exam together; a student who already took it is told apart. */
export async function actionAssignClass(
  input: z.infer<typeof classAssignSchema>
): Promise<Done<Given>> {
  const parsed = classAssignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: NOTHING };
  const caller = await writer();
  if (typeof caller === "string") return { ok: false, error: caller };
  const { cohortId, send, ...work } = parsed.data;
  if (!(await leadsClass(caller, cohortId)))
    return { ok: false, error: "This class isn't one of yours." };
  const problem = workProblem(caller, work);
  if (problem) return { ok: false, error: problem };
  const people = await assignPeople({ cohortId });
  if (people.length === 0) return { ok: false, error: "Nobody is in this class yet." };
  const to = people.map((p) => ({ id: p.id, clerkId: p.clerk_id }));
  const done = await giveHomework({
    by: caller.userId,
    to,
    work,
    send,
    together: true,
    zone: caller.zone,
  });
  if (!done) return { ok: false, error: NOT_SAVED };
  const { examForm } = work;
  const examOnly = !work.skillIds.length && work.mistakes === undefined;
  if (examForm !== undefined && examOnly && done.given === 0)
    return {
      ok: false,
      error: done.left.some((l) => l.why === "missing")
        ? "That exam wasn't found."
        : `Everyone in this class has taken ${examName(examForm, true)}.`,
    };
  return { ok: true, value: done };
}

/** How many mistakes each of these students still has to fix, asked when a mistake set is ticked. A class, or
 *  students of the tutor's own; by Clerk id. */
export async function actionMistakeCounts(
  input: { cohortId: string } | { clerkIds: string[] }
): Promise<Done<Record<string, MistakeCount>>> {
  const parsed = whoSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "That page wasn't found." };
  const caller = await tutorCaller();
  if (!caller) return { ok: false, error: "Sign in as a tutor to do that." };
  let of: string[];
  if ("cohortId" in parsed.data) {
    if (!(await leadsClass(caller, parsed.data.cohortId)))
      return { ok: false, error: "This class isn't one of yours." };
    of = (await assignPeople({ cohortId: parsed.data.cohortId })).map((p) => p.clerk_id);
  } else of = await teachable(caller, parsed.data.clerkIds);
  try {
    return { ok: true, value: Object.fromEntries(await countMistakesOf(of)) };
  } catch {
    return { ok: false, error: "The mistakes didn't load. Try again." };
  }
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
  const no = await whyNot(caller, row.student.clerk_id);
  if (no) return { ok: false, error: no };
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
// Flagged questions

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
  const no = studentClerk ? await whyNot(caller, studentClerk) : NOT_YOURS;
  if (no) return { ok: false, error: no };
  const { error } = await db()
    .from("flagged_questions")
    .update({ resolved: true, resolved_by: caller.clerkId, resolved_at: new Date().toISOString() })
    .eq("id", parsed.data.flagId);
  return error
    ? { ok: false, error: "That didn't save. Try again." }
    : { ok: true, value: undefined };
}

// ---------------------------------------------------------------------------------------------
// Account: the booking calendar and payouts, for a Karman tutor

export type AccountState = {
  cal: {
    connected: boolean;
    title: string | null;
    /** Connected, with no event chosen yet: students can't book. */
    pick: boolean;
    /** The events to choose from; empty when Cal.com has none, or would not list them. */
    types: { id: number; title: string }[];
  };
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
      cal: {
        connected: !!cal?.connected,
        title: cal?.eventTypeTitle ?? null,
        pick: !!cal?.needsEventTypePick,
        types,
      },
      payouts: {
        account: !!row?.stripe_connect_account_id,
        enabled: !!row?.stripe_payouts_enabled,
      },
    },
  };
}
