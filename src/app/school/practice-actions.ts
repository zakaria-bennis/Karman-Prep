"use server";
/*
 * The practice a class does together: starting it, who is where while it runs, and ending it. Each checks
 * that the class is the member's (src/lib/school/access.ts), as actions.ts does.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { VIEWING_AS, classForMember, requireSchoolContext } from "@/lib/school/access";
import { questionsForClass } from "@/lib/school/class-questions";
import { untypedAdmin } from "@/lib/school/db";
import { homeworkTitle } from "@/lib/school/homework";
import { openPractice, placesIn, practiceOf } from "@/lib/school/practice";
import {
  PRACTICE_LENGTHS,
  isLive,
  practiceEnds,
  type Placed,
  type PracticeTimes,
} from "@/lib/school/practice-rules";
import { dayKey } from "@/lib/student/streak";
import type { Result } from "./actions";

const uuid = z.string().uuid();
const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

const startSchema = z
  .object({
    classId: uuid,
    skillId: z.string().trim().min(1, "Pick a skill.").max(120),
    minutes: z.union([z.literal(10), z.literal(15), z.literal(20)]),
  })
  .strict();

const endedNow = (p: PracticeTimes) =>
  new Date(Math.min(Date.now(), practiceEnds(p) ?? Date.now())).toISOString();

/** Marks a practice over, at its own end when that has passed. */
async function close(id: string, p: PracticeTimes): Promise<boolean> {
  const { error } = await untypedAdmin()
    .from("school_assignments")
    .update({ practice_ended_at: endedNow(p) })
    .eq("id", id)
    .is("practice_ended_at", null);
  if (error) console.error("[school] practice not ended", error.message);
  return !error;
}

/** Starts a practice for the whole class. One already running is the answer: a class does one at a time. */
export async function startPractice(input: z.input<typeof startSchema>): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Pick a skill.");
  const { classId, skillId, minutes } = parsed.data;
  const title = homeworkTitle("skill_practice", skillId);
  if (!title) return fail("Pick a skill.");
  const cls = await classForMember(ctx, classId);
  if (!cls) return fail("That class was not found.");
  try {
    const db = untypedAdmin();
    const open = await openPractice(cls.id);
    if (open && isLive(open, Date.now())) return { ok: true, message: "", id: open.id };
    if (open && !(await close(open.id, open))) return fail("We couldn't start it. Try again.");
    const { data, error } = await db
      .from("school_assignments")
      .select("question_ids")
      .eq("class_id", cls.id)
      .not("question_ids", "is", null)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    const had = new Set(
      ((data ?? []) as { question_ids: string[] }[]).flatMap((r) => r.question_ids)
    );
    const { questions } = PRACTICE_LENGTHS.find((x) => x.minutes === minutes)!;
    const ids = await questionsForClass("skill_practice", skillId, had, questions);
    if (!ids) return fail("There aren't enough questions on this skill yet. Pick another skill.");
    const now = new Date();
    const made = await db
      .from("school_assignments")
      .insert({
        school_id: ctx.school.id,
        class_id: cls.id,
        assigned_by_user_id: ctx.viewer.userId,
        kind: "skill_practice",
        target_id: skillId,
        title,
        due_on: dayKey(now),
        question_ids: ids,
        practice_started_at: now.toISOString(),
        practice_minutes: minutes,
      })
      .select("id")
      .single();
    if (made.error?.code === "23505") {
      // started a moment ago, on another screen
      const other = await openPractice(cls.id);
      if (other) return { ok: true, message: "", id: other.id };
    }
    if (made.error) throw made.error;
    revalidatePath("/school", "layout");
    return { ok: true, message: "", id: made.data.id as string };
  } catch (e) {
    console.error("[school] practice not started", e);
    return fail("We couldn't start it. Try again.");
  }
}

const oneSchema = z.object({ classId: uuid, practiceId: uuid }).strict();

export type PracticeNow =
  | { ok: true; places: Placed[]; left: number; over: boolean }
  | { ok: false; message: string };

/** Where every student is, and the time left. It reads only. */
export async function practiceNow(input: z.input<typeof oneSchema>): Promise<PracticeNow> {
  const ctx = await requireSchoolContext();
  const parsed = oneSchema.safeParse(input);
  const cls = parsed.success ? await classForMember(ctx, parsed.data.classId) : null;
  if (!parsed.success || !cls) return fail("That class was not found.");
  try {
    const p = await practiceOf(cls.id, parsed.data.practiceId);
    if (!p) return fail("That practice was not found.");
    return {
      ok: true,
      places: await placesIn(p),
      left: practiceEnds(p)! - Date.now(),
      over: !!p.practice_ended_at,
    };
  } catch (e) {
    console.error("[school] practice not read", e);
    return fail("We couldn't read the class. Trying again.");
  }
}

export async function endPractice(input: z.input<typeof oneSchema>): Promise<Result> {
  const ctx = await requireSchoolContext();
  if (ctx.readOnly) return fail(VIEWING_AS);
  const parsed = oneSchema.safeParse(input);
  const cls = parsed.success ? await classForMember(ctx, parsed.data.classId) : null;
  const p = cls && parsed.success ? await practiceOf(cls.id, parsed.data.practiceId) : null;
  if (!p) return fail("That practice was not found.");
  if (!p.practice_ended_at && !(await close(p.id, p)))
    return fail("We couldn't end it. Try again.");
  revalidatePath("/school", "layout");
  return { ok: true, message: "" };
}
