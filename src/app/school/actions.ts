"use server";
/*
 * The school portal's teacher actions: classes, join codes, homework, students and nudges. Every input
 * is checked with Zod and every write re-checks on the server that the signed-in member may act on
 * that class (a teacher their own classes, an admin every class of their school:
 * src/lib/school/access.ts), and refuses while a Karman admin is only viewing as the member. Each returns a short result the screen shows; nothing redirects.
 * The admin's actions (teachers, hand-overs, billing) are in admin-actions.ts.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { count } from "@/components/portal-kit/format";
import {
  VIEWING_AS,
  classForMember,
  closedClasses,
  requireSchoolContext,
  type SchoolContext,
  visibleClasses,
} from "@/lib/school/access";
import { untypedAdmin } from "@/lib/school/db";
import { onceId } from "@/lib/school/once";
import { nudgeAll, type Nudged } from "@/lib/school/nudges";
import { questionsForClass } from "@/lib/school/class-questions";
import { SCHOOL_HOMEWORK_KINDS, homeworkTitle } from "@/lib/school/homework";
import { meetingSchema } from "@/lib/school/meeting";
import { tellHanded } from "@/lib/school/member-news";
import { longDay, nudgeLine, plainTitle } from "@/lib/school/piece";
import { isMember } from "@/lib/school/teachers";
import { CLASS_NAME_MAX, makeJoinCode } from "@/lib/school/terms";
import { today } from "./_portal/dates";
import { classGone } from "./class-gone";

export type Result = { ok: true; message: string; id?: string } | { ok: false; message: string };

const uuid = z.string().uuid();
const DAY_MS = 86_400_000;
const fail = (message: string): Result => ({ ok: false, message });
const refresh = () => revalidatePath("/school", "layout");

async function insertClassWithCode(schoolId: string, name: string, teacherUserId: string | null) {
  const supabase = untypedAdmin();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await supabase
      .from("school_classes")
      .insert({
        school_id: schoolId,
        name,
        teacher_user_id: teacherUserId,
        join_code: makeJoinCode(),
      })
      .select("id")
      .single();
    if (!error) return data.id as string;
    if (error.code !== "23505") throw error;
  }
  throw new Error("Could not find a free join code");
}

const nameSchema = z
  .string()
  .trim()
  .min(1, "Give the class a name.")
  .max(CLASS_NAME_MAX, `Keep the name to ${CLASS_NAME_MAX} letters.`);

/** Said after a class is named as another one is: two periods can be called the same on purpose. */
const TWIN = " Another class has the same name.";
const hasTwin = async (ctx: SchoolContext, name: string, own?: string): Promise<boolean> =>
  (await visibleClasses(ctx)).some(
    (c) => c.id !== own && c.name.trim().toLowerCase() === name.toLowerCase()
  );

const createSchema = z.object({ name: nameSchema, teacherUserId: uuid.nullable() }).strict();

/** Makes a class: a teacher's own, or whoever's an admin picks (or nobody's yet). */
export async function createClass(input: z.input<typeof createSchema>): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { name, teacherUserId } = parsed.data;
  const teacher = ctx.role === "admin" ? teacherUserId : ctx.viewer.userId;
  if (ctx.role === "admin" && teacher && !(await isMember(ctx.school.id, teacher)))
    return fail("That teacher is not part of your school.");
  try {
    const twin = await hasTwin(ctx, name);
    const id = await insertClassWithCode(ctx.school.id, name, teacher);
    if (teacher && teacher !== ctx.viewer.userId)
      await tellHanded(teacher, {
        from: ctx.viewer.firstName ?? "Your school",
        classId: id,
        className: name,
        fresh: true,
      });
    refresh();
    return { ok: true, message: `${name} is ready.${twin ? TWIN : ""}`, id };
  } catch (e) {
    console.error("[school] create class failed", e);
    return fail("We couldn't make the class. Try again.");
  }
}

export async function renameClass(input: { classId: string; name: string }): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const id = uuid.safeParse(input?.classId);
  const name = nameSchema.safeParse(input?.name);
  if (!id.success) return fail("That class was not found.");
  if (!name.success) return fail(name.error.issues[0].message);
  const cls = await classForMember(ctx, id.data);
  if (!cls) return classGone(ctx, id.data);
  const twin = await hasTwin(ctx, name.data, cls.id);
  const { error } = await untypedAdmin()
    .from("school_classes")
    .update({ name: name.data })
    .eq("id", cls.id);
  if (error) return fail("We couldn't rename it. Try again.");
  refresh();
  return { ok: true, message: `Renamed to ${name.data}.${twin ? TWIN : ""}` };
}

const saveMeetingSchema = z.object({ classId: uuid, meeting: meetingSchema.nullable() }).strict();

/** Keeps the class's Zoom link with its days and time, or takes it away: its students' Join button. */
export async function saveMeeting(input: z.input<typeof saveMeetingSchema>): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const parsed = saveMeetingSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the link.");
  const cls = await classForMember(ctx, parsed.data.classId);
  if (!cls) return classGone(ctx, parsed.data.classId);
  const { error } = await untypedAdmin()
    .from("school_classes")
    .update({ meeting: parsed.data.meeting })
    .eq("id", cls.id);
  if (error) {
    console.error("[school] meeting not saved", error.message);
    return fail("We couldn't save the link. Try again.");
  }
  refresh();
  return { ok: true, message: parsed.data.meeting ? "Saved." : "The link is gone." };
}

export async function archiveClass(input: { classId: string }): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const id = uuid.safeParse(input?.classId);
  const cls = id.success ? await classForMember(ctx, id.data) : null;
  if (!cls) return classGone(ctx, input?.classId);
  // its students leave and it closes in one guarded step (close_school_class locks the class row), so a
  // student joining in between never sits in a closed class. One who sits in another class of the school
  // keeps the school's Pro
  const { data: left, error } = await untypedAdmin().rpc("close_school_class", {
    p_school_id: ctx.school.id,
    p_class_id: cls.id,
    p_actor_id: ctx.viewer.userId,
  });
  if (error) {
    console.error("[school] close class failed", error.message);
    return fail("We couldn't close the class. Try again.");
  }
  if (typeof left !== "number") return fail("That class is closed already.");
  refresh();
  return {
    ok: true,
    message: `${cls.name} is closed. You can open it again at the end of Classes.`,
  };
}

/** Opens a closed class with the students who sat in it when it closed (reopen_school_class). */
export async function reopenClass(input: { classId: string }): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const id = uuid.safeParse(input?.classId);
  const cls = id.success ? (await closedClasses(ctx)).find((c) => c.id === id.data) : null;
  if (!cls) return fail("That class is open already, or it is not one of yours.");
  // those who left with the class, counted before it opens: not all of them may come back
  const { count: had } = await untypedAdmin()
    .from("school_seats")
    .select("id", { count: "exact", head: true })
    .eq("class_id", cls.id)
    .eq("removed_at", cls.closedAt);
  const { data: back, error } = await untypedAdmin().rpc("reopen_school_class", {
    p_school_id: ctx.school.id,
    p_class_id: cls.id,
  });
  if (error) {
    console.error("[school] class not opened again", error.message);
    return fail("We couldn't open the class. Try again.");
  }
  if (typeof back !== "number") return fail("That class is open already.");
  refresh();
  const away = Math.max(0, (had ?? back) - back);
  return {
    ok: true,
    message: [
      `${cls.name} is open again${back || away ? ` with ${count(back)} ${back === 1 ? "student" : "students"}` : ""}.`,
      away &&
        `${count(away)} ${away === 1 ? "was" : "were"} not added because they joined another school or left yours.`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/** Gives a class a new join code, or null when it could not be saved. */
async function freshCode(classId: string): Promise<string | null> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = makeJoinCode();
    const { error } = await untypedAdmin()
      .from("school_classes")
      .update({ join_code: code })
      .eq("id", classId);
    if (!error) return code;
    if (error.code !== "23505") break;
  }
  return null;
}

export async function newJoinCode(input: { classId: string }): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const id = uuid.safeParse(input?.classId);
  const cls = id.success ? await classForMember(ctx, id.data) : null;
  if (!cls) return classGone(ctx, input?.classId);
  const code = await freshCode(cls.id);
  if (!code) return fail("We couldn't make a new code. Try again.");
  refresh();
  return { ok: true, message: `New code: ${code}. The old one no longer works.` };
}

const dueSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a due date.");
const COMING_YEAR = "Pick a due date in the coming year.";
/** From today on, by the day the portal keeps (_portal/dates.ts), as its date box starts. */
const inTheComingYear = (dueOn: string): boolean =>
  dueOn >= today() && Date.parse(`${dueOn}T00:00:00Z`) <= Date.now() + 366 * DAY_MS;

const assignSchema = z
  .object({
    classIds: z.array(uuid).min(1, "Pick a class.").max(200, "Pick fewer classes."),
    kind: z.enum(SCHOOL_HOMEWORK_KINDS),
    targetId: z.string().trim().max(120).nullable(),
    dueOn: dueSchema,
    /** Only these students of the one class picked; left out, the whole class. */
    seatIds: z.array(uuid).min(1, "Pick a student.").max(200).nullable().optional(),
    /** Each student gets their own questions; left out, everyone gets the same ones. */
    personalized: z.boolean().optional(),
    /** The sheet it was sent from: the same choice pressed twice on it is assigned once. */
    press: uuid,
  })
  .strict()
  .refine((v) => !v.seatIds || v.classIds.length === 1, "Pick students from one class.");

/** The students in these active seats of one class (users.id), or null when any seat is not in it. */
async function studentsIn(classId: string, seatIds: readonly string[]): Promise<string[] | null> {
  const want = [...new Set(seatIds)];
  const { data, error } = await untypedAdmin()
    .from("school_seats")
    .select("id, student_user_id")
    .eq("class_id", classId)
    .in("id", want)
    .is("removed_at", null);
  if (error) throw error;
  const rows = (data ?? []) as { id: string; student_user_id: string }[];
  return rows.length === want.length ? [...new Set(rows.map((r) => r.student_user_id))] : null;
}

/** The questions of work a class shares, never the ones it was given before while there are others; null
 *  when the bank has too few. */
async function sharedQuestions(
  classIds: readonly string[],
  kind: "skill_practice" | "domain_quiz",
  targetId: string
): Promise<string[] | null> {
  const { data, error } = await untypedAdmin()
    .from("school_assignments")
    .select("question_ids")
    .in("class_id", [...classIds])
    .not("question_ids", "is", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  const had = new Set(
    ((data ?? []) as { question_ids: string[] }[]).flatMap((r) => r.question_ids)
  );
  return questionsForClass(kind, targetId, had);
}

/** Assigns one piece of work to one or more classes at once, or to a few students of one class. Everyone
 *  gets the same questions, unless it is personalized; a full-length test is each student's next one. */
export async function assignWork(input: z.input<typeof assignSchema>): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const parsed = assignSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the form.");
  const { classIds, kind, dueOn } = parsed.data;
  const targetId = kind === "full_length_test" ? null : parsed.data.targetId || null;
  const title = homeworkTitle(kind, targetId);
  if (!title) return fail(kind === "domain_quiz" ? "Pick an area." : "Pick a skill.");
  if (!inTheComingYear(dueOn)) return fail(COMING_YEAR);
  const mine = new Map((await visibleClasses(ctx)).map((c) => [c.id, c]));
  const classes = [...new Set(classIds)].map((id) => mine.get(id));
  if (classes.some((c) => !c)) return classGone(ctx, ...classIds);
  let few: string[] | null = null;
  if (parsed.data.seatIds) {
    try {
      few = await studentsIn(classes[0]!.id, parsed.data.seatIds);
    } catch (e) {
      console.error("[school] assign could not read the students", e);
      return fail("We couldn't assign it. Try again.");
    }
    if (!few) return fail("Those students are not in this class.");
  }
  let questions: string[] | null = null;
  if (kind !== "full_length_test" && !parsed.data.personalized) {
    try {
      questions = await sharedQuestions(
        classes.map((c) => c!.id),
        kind,
        targetId!
      );
    } catch (e) {
      console.error("[school] assign could not choose the questions", e);
      return fail("We couldn't assign it. Try again.");
    }
    if (!questions)
      return fail("There aren't enough questions here for the whole class. Turn on Personalized.");
  }
  const { error } = await untypedAdmin()
    .from("school_assignments")
    .insert(
      classes.map((c) => ({
        id: onceId("assign", ctx.viewer.userId, JSON.stringify(parsed.data), c!.id),
        school_id: ctx.school.id,
        class_id: c!.id,
        assigned_by_user_id: ctx.viewer.userId,
        kind,
        target_id: targetId,
        title,
        due_on: dueOn,
        ...(few ? { student_user_ids: few } : {}),
        ...(questions ? { question_ids: questions } : {}),
      }))
    );
  // the same press came a moment ago: it is assigned
  if (error && error.code !== "23505") {
    console.error("[school] assign failed", error.message);
    return fail("We couldn't assign it. Try again.");
  }
  refresh();
  const to = few
    ? `${few.length} ${few.length === 1 ? "student" : "students"}`
    : classes.length === 1
      ? classes[0]!.name
      : `${classes.length} classes`;
  return {
    ok: true,
    message: `${plainTitle(title)} sent to ${to}, due ${longDay(dueOn, today())}.`,
  };
}

/** The assignment if it belongs to a class this member may manage. */
async function assignmentFor(
  ctx: Awaited<ReturnType<typeof requireSchoolContext>>,
  assignmentId: string
) {
  const { data } = await untypedAdmin()
    .from("school_assignments")
    .select("id, class_id, title, due_on")
    .eq("id", assignmentId)
    .eq("school_id", ctx.school.id)
    .is("cancelled_at", null)
    .maybeSingle();
  if (!data) return null;
  const cls = await classForMember(ctx, data.class_id as string);
  return cls
    ? { ...(data as { id: string; class_id: string; title: string; due_on: string }), cls }
    : null;
}

const dueInput = z.object({ assignmentId: uuid, dueOn: dueSchema }).strict();

/** A new due date for homework that is out: its students see it at once, and what is done stays done. */
export async function changeDue(input: z.input<typeof dueInput>): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const parsed = dueInput.safeParse(input);
  if (!parsed.success) return fail("Pick a due date.");
  if (!inTheComingYear(parsed.data.dueOn)) return fail(COMING_YEAR);
  const a = await assignmentFor(ctx, parsed.data.assignmentId);
  if (!a) return fail("That homework was taken off, or it is not one of yours.");
  const { error } = await untypedAdmin()
    .from("school_assignments")
    .update({ due_on: parsed.data.dueOn })
    .eq("id", a.id);
  if (error) return fail("We couldn't change the date. Try again.");
  refresh();
  return {
    ok: true,
    message: `${plainTitle(a.title)} is now due ${longDay(parsed.data.dueOn, today())}.`,
  };
}

export async function cancelAssignment(input: { assignmentId: string }): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const id = uuid.safeParse(input?.assignmentId);
  const a = id.success ? await assignmentFor(ctx, id.data) : null;
  if (!a) return fail("That homework was taken off, or it is not one of yours.");
  const { error } = await untypedAdmin()
    .from("school_assignments")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", a.id);
  if (error) return fail("We couldn't take it off. Try again.");
  refresh();
  return { ok: true, message: `${plainTitle(a.title)} is off ${a.cls.name}'s Homework.` };
}

/** Moved, removed, or given to another teacher with their class since the page was read. */
const NOT_HERE =
  "This student is not in that class any more, or the class is not yours. Reload the page.";

/** An active seat, with its student, in a class this member may manage. */
async function seatFor(ctx: Awaited<ReturnType<typeof requireSchoolContext>>, seatId: string) {
  const { data: seat } = await untypedAdmin()
    .from("school_seats")
    .select(
      "id, class_id, student_user_id, student:users!school_seats_student_user_id_fkey (first_name, last_name)"
    )
    .eq("id", seatId)
    .eq("school_id", ctx.school.id)
    .is("removed_at", null)
    .maybeSingle();
  const cls = seat ? await classForMember(ctx, seat.class_id as string) : null;
  return seat && cls ? { seat, cls } : null;
}

/** Who sits in it. */
const studentOf = ({ student }: { student: unknown }) =>
  (Array.isArray(student) ? student[0] : student) as {
    first_name: string | null;
    last_name: string | null;
  } | null;

const moveSchema = z.object({ seatId: uuid, toClassId: uuid }).strict();

/** Moves a student to another class this member may manage, in one step, so their Pro never stops
 *  (move_school_student). */
export async function moveStudent(input: z.input<typeof moveSchema>): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const parsed = moveSchema.safeParse(input);
  const found = parsed.success ? await seatFor(ctx, parsed.data.seatId) : null;
  if (!parsed.success || !found) return fail(NOT_HERE);
  const to = await classForMember(ctx, parsed.data.toClassId);
  if (!to) return classGone(ctx, parsed.data.toClassId);
  const { data: moved, error } = await untypedAdmin().rpc("move_school_student", {
    p_school_id: ctx.school.id,
    p_seat_id: parsed.data.seatId,
    p_to_class_id: to.id,
    p_actor_id: ctx.viewer.userId,
  });
  if (error || !moved) {
    if (error) console.error("[school] student not moved", error.message);
    return fail("We couldn't move them. Try again.");
  }
  refresh();
  const who = studentOf(found.seat);
  const name = [who?.first_name, who?.last_name].filter(Boolean).join(" ") || "The student";
  return { ok: true, message: `${name} moved to ${to.name}.` };
}

export async function removeStudent(input: { seatId: string }): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const id = uuid.safeParse(input?.seatId);
  const found = id.success ? await seatFor(ctx, id.data) : null;
  if (!found) return fail(NOT_HERE);
  const { seat, cls } = found;
  // the seat and, with their last one, the school's Pro go in one step: both or neither (leave_school_class)
  const { data: left, error } = await untypedAdmin().rpc("leave_school_class", {
    p_school_id: ctx.school.id,
    p_seat_id: seat.id,
    p_actor_id: ctx.viewer.userId,
  });
  if (error || !left) {
    if (error) console.error("[school] student not removed", error.message);
    return fail("We couldn't remove them. Try again.");
  }
  const student = studentOf(seat);
  // they know the class's code, so it changes with them
  const code = await freshCode(cls.id);
  if (!code) console.error("[school] no new code after a removal", { classId: cls.id });
  refresh();
  const who = [student?.first_name, student?.last_name].filter(Boolean).join(" ") || "The student";
  const said = `${who} is out of ${cls.name}.`;
  return {
    ok: true,
    message: code
      ? `${said} The class's new code is ${code}.`
      : `${said} Its code did not change: make a new one so they can't come back with it.`,
  };
}

const nudgeSchema = z
  .object({
    to: z
      .array(
        z.object({
          classId: uuid,
          seatIds: z.array(uuid).min(1, "Pick someone to nudge.").max(5000),
        })
      )
      .min(1, "Pick someone to nudge.")
      .max(1000),
    assignmentId: uuid.nullable().optional(),
  })
  .strict();

/**
 * Emails a short nudge to students of one class or of many: about an assignment, or to practice. A student
 * nudged in the last 20 hours is skipped. Each nudge is recorded, so the screen can say "Nudged".
 * All in one request: one for each class waited for the one before it, which took a big school half a minute.
 */
export async function nudgeStudents(input: z.input<typeof nudgeSchema>): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const parsed = nudgeSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check who to nudge.");
  const { to, assignmentId } = parsed.data;
  const mine = new Set((await visibleClasses(ctx)).map((c) => c.id));
  if (to.some((x) => !mine.has(x.classId))) return classGone(ctx, ...to.map((x) => x.classId));
  const a = assignmentId ? await assignmentFor(ctx, assignmentId) : null;
  if (assignmentId && (!a || to.some((x) => x.classId !== a.class_id)))
    return fail("That homework was taken off, or it is not one of yours.");
  let got: Nudged;
  try {
    got = await nudgeAll(ctx, to, {
      assignmentId: a?.id ?? null,
      about: a
        ? nudgeLine(a.title, a.due_on, today())
        : "Ten minutes of practice today keeps your skills moving.",
    });
  } catch (e) {
    console.error("[school] nudge failed", e);
    return fail("We couldn't send the nudge. Try again.");
  }
  const { found, reached, already, missed, failed } = got;
  if (!found) return fail("Those students are not in this class.");
  if (failed) return fail("We couldn't send the nudge. Try again.");
  if (!reached)
    return missed
      ? fail("The nudge could not be sent. Try again in a little while.")
      : { ok: true, message: "Already nudged today. You can send one a day." };
  refresh();
  return {
    ok: true,
    message: `Nudged ${count(reached)} ${reached === 1 ? "student" : "students"}.${already ? ` ${count(already)} already had one today.` : ""}${missed ? ` ${count(missed)} could not be reached.` : ""}`,
  };
}
