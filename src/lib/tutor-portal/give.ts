// Gives homework to one student, several or a class. Server only; the caller has checked the tutor may set
// work for everyone in `to`. A student who cannot take a piece is left out of that piece and told apart
// (`left`), and the others still get it. `send` names one press of Assign: every row's id is made from it, so
// the same press arriving twice writes each row once, due on the later one's day. Work a student already has
// open, whatever day it is due (a second class, another tab), is not given again, as on Assign all.
import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readByIds } from "@/lib/db/read-all";
import { examName, examOrder, isPlacement } from "@/lib/exams/placement";
import { examsOnPlan } from "@/lib/exams/plan-exams";
import { formNumbers } from "@/lib/exams/store";
import { cannotAssign } from "@/lib/exams/tutor-pick";
import { getPlan, PLAN_ENTITLEMENTS } from "@/lib/plans";
import {
  countFor,
  mistakeSkill,
  mistakeTitle,
  MISTAKE_HOMEWORK,
} from "@/lib/play/mistake-homework";
import { countMistakesOf } from "@/lib/play/server/mistake-homework";
import { skill72, SKILLS72 } from "@/lib/skills/ids72";
import { createAdminClient } from "@/lib/supabase/server";
import { finishedSets } from "./finished-sets";
import type { Given, Got, Left } from "./give-words";
import { finishedAt } from "./homework-done";

/** Untyped: the generated types predate tutor_homework. */
const db = () => createAdminClient() as unknown as SupabaseClient;

export type GiveTo = { id: string; clerkId: string };
export type GiveWork = {
  skillIds: readonly string[];
  examForm?: number;
  /** A mistake set: its skill, or MIXED (src/lib/play/mistake-homework.ts). */
  mistakes?: string;
  dueOn: string;
};
type Piece = { kind: string; target_id: string | null; exam_form: number | null; title: string };

/** One id for the same parts: a row's, for this press of Assign, this student and this piece. */
export function rowId(parts: readonly (string | number | null)[]): string {
  const hex = createHash("sha256").update(parts.join("|")).digest("hex");
  const variant = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const read = <T>({ data, error }: { data: unknown; error: unknown }): T[] => {
  if (error) throw error;
  return (data ?? []) as T[];
};

/** Who cannot take this exam, and why. Null when it could not be read: nothing is assigned then, rather than
 *  an exam already taken. A class takes its exam together, whatever each one's plan. */
async function examLeft(
  to: readonly GiveTo[],
  form: number,
  together: boolean
): Promise<Left[] | null> {
  const [forms, sat, limits] = await Promise.all([
    formNumbers().then(examOrder),
    readByIds(
      to.map((p) => p.clerkId),
      async (some) =>
        read<{ student_id: string }>(
          await db()
            .from("exam_sittings")
            .select("student_id, form")
            .eq("form", form)
            .in("student_id", some)
        )
    ).catch(() => null),
    Promise.all(
      to.map((p) =>
        together
          ? null
          : getPlan(p.clerkId).then(
              (plan) => plan.entitlements.fullLengthTestLimit,
              () => PLAN_ENTITLEMENTS.free.fullLengthTestLimit
            )
      )
    ),
  ]);
  if (!sat) return null;
  const took = new Set(sat.map((x) => x.student_id));
  return to.flatMap(({ clerkId }, i) => {
    const why = cannotAssign({
      form,
      forms,
      started: took.has(clerkId) ? [form] : [],
      onPlan: together
        ? new Set(forms.filter((f) => !isPlacement(f)))
        : examsOnPlan(forms, limits[i]),
    });
    return why ? [{ clerkId, why }] : [];
  });
}

type Row = Piece & { id: string; student_user_id: string; due_on: string };
const same = (r: Omit<Row, "id" | "due_on">) => [r.student_user_id, r.kind, r.target_id].join("|");

/** The work these students still have open that this would only repeat: same student, same work, whatever
 *  day it is due. An exam is not among it: choosing one takes the earlier one back. Rows of this very press are not either. */
async function alreadyOpen(
  to: readonly GiveTo[],
  rows: readonly Row[]
): Promise<Set<string> | null> {
  const asked = rows.filter((r) => r.exam_form === null);
  if (!asked.length) return new Set();
  const due = await readByIds(
    to.map((p) => p.id),
    async (some) =>
      read<Row & { created_at: string }>(
        await db()
          .from("tutor_homework")
          .select("id, student_user_id, kind, target_id, exam_form, title, due_on, created_at")
          .in("student_user_id", some)
          .in("target_id", [...new Set(asked.map((r) => r.target_id!))])
          .eq("status", "assigned")
      )
  ).catch(() => null);
  if (!due) return null;
  const wanted = new Set(asked.map(same));
  const ours = new Set(rows.map((r) => r.id));
  const open = due.filter((h) => wanted.has(same(h)) && !ours.has(h.id));
  if (!open.length) return new Set();
  // a skill's homework is finished by its set, not by a mark on the row: finished work can be set again
  const clerkOf = new Map(to.map((p) => [p.id, p.clerkId]));
  const runs = await finishedSets(
    db(),
    open.map((h) => clerkOf.get(h.student_user_id)!)
  );
  return new Set(
    open
      .filter(
        (h) =>
          !finishedAt(
            h,
            runs.filter((r) => r.student_id === clerkOf.get(h.student_user_id))
          )
      )
      .map(same)
  );
}

/** Given by an earlier arrival of the same press: pressed again, it is due on the day asked now, and one taken back
 *  since is given again. */
async function giveAgain(ids: readonly string[], due_on: string): Promise<boolean> {
  const now = new Date().toISOString();
  const back = { status: "assigned", cancelled_at: null, updated_at: now, due_on };
  return readByIds(ids, async (some) =>
    read(
      await db()
        .from("tutor_homework")
        .update(back)
        .in("id", some)
        .neq("status", "completed")
        .select("id")
    )
  ).then(
    () => true,
    () => false
  );
}

/** A piece's name in what was given (give-words.ts Got). */
const keyOf = (r: Piece): string =>
  r.exam_form !== null ? "exam" : r.kind === MISTAKE_HOMEWORK ? "mistakes" : r.target_id!;

/** Whoever has none of the mistakes this set would ask. Null when they could not be counted. */
async function mistakesLeft(to: readonly GiveTo[], target: string): Promise<Left[] | null> {
  try {
    const counts = await countMistakesOf(to.map((p) => p.clerkId));
    return to
      .filter((p) => !countFor(counts.get(p.clerkId)!, target))
      .map((p) => ({ clerkId: p.clerkId, why: "none" as const }));
  } catch (error) {
    console.error("[homework] mistakes not counted:", error);
    return null;
  }
}

/** Whether an outside tutor may choose another exam over the one a Karman tutor set and the student has not
 *  taken yet (founder, 2026-12-30: no). */
const OUTSIDE_REPLACES_KARMAN = false;

/** Whoever has an exam from a Karman tutor (or an admin) still to take. Null when it could not be read. */
async function karmanExamLeft(to: readonly GiveTo[]): Promise<Left[] | null> {
  const { data, error } = await db()
    .from("tutor_homework")
    .select("student_user_id, exam_form, assigned_by_user_id")
    .in(
      "student_user_id",
      to.map((p) => p.id)
    )
    .eq("status", "assigned")
    .not("exam_form", "is", null);
  if (error) return null;
  type Chosen = { student_user_id: string; exam_form: number; assigned_by_user_id: string };
  const chosen = (data ?? []) as Chosen[];
  if (!chosen.length) return [];
  const [staff, taken] = await Promise.all([
    db()
      .from("users")
      .select("id")
      .in("id", [...new Set(chosen.map((h) => h.assigned_by_user_id))])
      .in("role", ["tutor", "admin"]),
    db()
      .from("exam_sittings")
      .select("student_id, form")
      .in(
        "student_id",
        to.map((p) => p.clerkId)
      ),
  ]);
  if (staff.error || taken.error) return null;
  const karman = new Set(((staff.data ?? []) as { id: string }[]).map((u) => u.id));
  const took = new Set(
    ((taken.data ?? []) as { student_id: string; form: number }[]).map(
      (x) => `${x.student_id}|${x.form}`
    )
  );
  return to
    .filter((p) =>
      chosen.some(
        (h) =>
          h.student_user_id === p.id &&
          karman.has(h.assigned_by_user_id) &&
          !took.has(`${p.clerkId}|${h.exam_form}`)
      )
    )
    .map((p) => ({ clerkId: p.clerkId, why: "karman" as const }));
}

/** Takes back the exam chosen before, so a student has one chosen exam at a time. */
async function takeBackOlder(students: readonly string[], keep: ReadonlySet<string>) {
  const now = new Date().toISOString();
  try {
    const open = await readByIds(students, async (some) =>
      read<{ id: string }>(
        await db()
          .from("tutor_homework")
          .select("id")
          .in("student_user_id", some)
          .eq("status", "assigned")
          .not("exam_form", "is", null)
      )
    );
    await readByIds(
      open.map((h) => h.id).filter((id) => !keep.has(id)),
      async (some) =>
        read(
          await db()
            .from("tutor_homework")
            .update({ status: "cancelled", cancelled_at: now, updated_at: now })
            .in("id", some)
            .eq("status", "assigned")
        )
    );
    return true;
  } catch {
    return false;
  }
}

/** Null when it was not saved. */
export async function giveHomework({
  by,
  to: asked,
  work,
  send = crypto.randomUUID(),
  together = false,
  whole = false,
  outside = false,
}: {
  /** The tutor's users.id. */
  by: string;
  to: readonly GiveTo[];
  work: GiveWork;
  send?: string;
  /** A class: its exam does not ask each student's plan. */
  together?: boolean;
  /** All of it or nothing: with anyone left out of a piece, nothing is saved. */
  whole?: boolean;
  /** An outside tutor gives it: an exam a Karman tutor set stays. */
  outside?: boolean;
}): Promise<Given | null> {
  // someone in two classes, or named twice, gets it once
  const to = [...new Map(asked.map((p) => [p.id, p])).values()];
  const { examForm, dueOn } = work;
  const [cannot, karman, noMistakes] = await Promise.all([
    examForm === undefined ? [] : examLeft(to, examForm, together),
    examForm === undefined || !outside || OUTSIDE_REPLACES_KARMAN ? [] : karmanExamLeft(to),
    work.mistakes === undefined ? [] : mistakesLeft(to, work.mistakes),
  ]);
  if (!cannot || !karman || !noMistakes) return null;
  // one reason each: the exam itself first
  const noExams = [
    ...cannot,
    ...karman.filter((l) => !cannot.some((c) => c.clerkId === l.clerkId)),
  ];
  const left = [...noExams, ...noMistakes];
  if (whole && left.length) return { given: 0, got: {}, left };
  const noExam = new Set(noExams.map((l) => l.clerkId));
  const noMistake = new Set(noMistakes.map((l) => l.clerkId));
  const skills: Piece[] = [...new Set(work.skillIds)].map((id) => ({
    kind: "skill_practice",
    target_id: id,
    exam_form: null,
    title: skill72(id)?.name ?? id,
  }));
  const exam: Piece | null =
    examForm === undefined
      ? null
      : {
          kind: "full_length_test",
          target_id: null,
          exam_form: examForm,
          title: examName(examForm),
        };
  const skill = mistakeSkill(work.mistakes ?? null);
  const mistakes: Piece | null =
    work.mistakes === undefined
      ? null
      : {
          kind: MISTAKE_HOMEWORK,
          target_id: skill?.id ?? work.mistakes,
          exam_form: null,
          title: mistakeTitle(skill),
        };
  const wanted: Row[] = to.flatMap((p) =>
    [
      ...(exam && !noExam.has(p.clerkId) ? [exam] : []),
      ...(mistakes && !noMistake.has(p.clerkId) ? [mistakes] : []),
      ...skills,
    ].map((piece) => ({
      id: rowId([by, send, p.id, piece.kind, piece.target_id, piece.exam_form]),
      student_user_id: p.id,
      ...piece,
      due_on: dueOn,
    }))
  );
  const open = await alreadyOpen(to, wanted);
  if (!open) return null;
  const rows = wanted
    .filter((r) => !open.has(same(r)))
    .map((r) => ({ ...r, assigned_by_user_id: by, note: null, status: "assigned" }));
  const clerkOf = new Map(to.map((p) => [p.id, p.clerkId]));
  const got: Got = {};
  for (const r of rows) (got[keyOf(r)] ??= []).push(clerkOf.get(r.student_user_id)!);
  // whoever has some of it already is told apart: all of what was meant for them, or the piece
  const gets = new Set(rows.map((r) => r.student_user_id));
  const told = new Set(left.map((l) => l.clerkId));
  for (const p of to) {
    const held = wanted.filter((r) => r.student_user_id === p.id && open.has(same(r)));
    if (!held.length) continue;
    if (!gets.has(p.id) && !told.has(p.clerkId)) left.push({ clerkId: p.clerkId, why: "has" });
    else for (const r of held) left.push({ clerkId: p.clerkId, why: "has", piece: keyOf(r) });
  }
  if (!rows.length) return { given: 0, got, left };
  const { data: made, error } = await db()
    .from("tutor_homework")
    .upsert(rows, { onConflict: "id", ignoreDuplicates: true })
    .select("id");
  if (error) return null;
  const now = new Set((made as { id: string }[]).map((r) => r.id));
  if (
    !(await giveAgain(
      rows.map((r) => r.id).filter((id) => !now.has(id)),
      dueOn
    ))
  )
    return null;
  const withExam = rows.filter((r) => r.exam_form !== null);
  if (
    withExam.length &&
    !(await takeBackOlder(
      withExam.map((r) => r.student_user_id),
      new Set(withExam.map((r) => r.id))
    ))
  )
    return null;
  return { given: gets.size, got, left };
}

/** One press giving one student skills, whatever skills and day it has each time it is pressed. */
export interface Press {
  by: string;
  /** users.id */
  to: string;
  send: string;
}
const rowsOf = ({ by, to, send }: Press) =>
  SKILLS72.map((k) => rowId([by, send, to, "skill_practice", k.id, null]));

/** What this press gave already and was not taken back, when it is pressed again. Null when it could not be read. */
export async function givenByPress(press: Press): Promise<Row[] | null> {
  const { data, error } = await db()
    .from("tutor_homework")
    .select("*")
    .in("id", rowsOf(press))
    .neq("status", "cancelled");
  return error ? null : ((data ?? []) as Row[]);
}

/** Leaves of a press only these, as they were: the rest went with a status that was not sent, or that says other
 *  homework now. */
export async function takeBackPress(press: Press, keep: readonly Row[] = []): Promise<boolean> {
  const ids = rowsOf(press).filter((id) => !keep.some((r) => r.id === id));
  const { error } = await db().from("tutor_homework").delete().in("id", ids);
  const back = keep.length
    ? await db()
        .from("tutor_homework")
        .upsert([...keep], { onConflict: "id" })
    : { error: null };
  const wrong = error ?? back.error;
  if (wrong) console.error("[homework] not taken back:", wrong.message);
  return !wrong;
}
