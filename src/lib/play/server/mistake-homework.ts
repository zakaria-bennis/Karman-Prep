/*
 * Server only. The rows behind a mistake set given as homework (../mistake-homework.ts): what one asks for, how many
 * mistakes a student has, and marking it complete when its set is handed in (assembler/finish-run.ts).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { homeworkOfScope, MISTAKE_HOMEWORK, type MistakeCount } from "../mistake-homework";
import { missedQuestions } from "./missed";
import { skills72Of } from "./pool72";

const db = () => createAdminClient() as unknown as SupabaseClient;

export type MistakeHomework = {
  target_id: string | null;
  title: string;
  status: "assigned" | "completed" | "cancelled";
};

/** This student's homework by its id; null when it is not theirs or is not a mistake set. */
export async function loadMistakeHomework(
  clerkId: string,
  id: string
): Promise<MistakeHomework | null> {
  const { data, error } = await db()
    .from("tutor_homework")
    .select(
      "target_id, title, status, kind, student:users!tutor_homework_student_user_id_fkey(clerk_id)"
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Homework could not be loaded");
  const row = data as
    | (MistakeHomework & { kind: string; student: { clerk_id: string } | null })
    | null;
  return row && row.kind === MISTAKE_HOMEWORK && row.student?.clerk_id === clerkId ? row : null;
}

/** The mistakes a student still has to fix, counted as a set would find them. Throws when they cannot be read. */
export async function countMistakes(clerkId: string): Promise<MistakeCount> {
  const missed = await missedQuestions(clerkId);
  const filed = await skills72Of(missed, new Map(missed.map((m) => [m.questionId, m.tag])));
  const skills: Record<string, number> = {};
  for (const m of missed) {
    const id = filed.get(m.questionId)?.id;
    if (id) skills[id] = (skills[id] ?? 0) + 1;
  }
  return { all: missed.length, skills };
}

/** Several students', a few at a time: each is four reads of the database. */
export async function countMistakesOf(
  clerkIds: readonly string[]
): Promise<Map<string, MistakeCount>> {
  const out = new Map<string, MistakeCount>();
  for (let i = 0; i < clerkIds.length; i += 5) {
    const some = clerkIds.slice(i, i + 5);
    const counts = await Promise.all(some.map(countMistakes));
    some.forEach((id, k) => out.set(id, counts[k]));
  }
  return out;
}

/** Marks a homework complete. One taken back meanwhile stays taken back. Never throws: the set itself is saved, and
 *  a row this could not mark is marked when the student next opens it (play-runs.ts). */
export async function completeMistakeHomework(id: string, at: string): Promise<void> {
  for (let tries = 0; tries < 2; tries++) {
    try {
      const { error } = await db()
        .from("tutor_homework")
        .update({ status: "completed", completed_at: at, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("kind", MISTAKE_HOMEWORK)
        .eq("status", "assigned");
      if (!error) return;
      console.error("[homework] mistake set not marked done:", error.code ?? error.message);
    } catch (error) {
      console.error("[homework] mistake set not marked done:", error);
    }
  }
}

/** After a run is finished: when it was a homework's, the homework is complete. */
export async function completeHomeworkOf(run: {
  scope: string | null;
  completedAt: string | null;
}): Promise<void> {
  const id = homeworkOfScope(run.scope);
  if (id && run.completedAt) await completeMistakeHomework(id, run.completedAt);
}

type OpenSet = { id: string; sections: { questionIds?: string[] }[] | null };

/** The questions in this student's other mistake sets that are begun and not handed in. On a plan with a question
 *  limit they are spoken for: a set once begun is always graded whole (assembler/begun-run.ts). */
export async function heldByOtherSets(clerkId: string, scope: string): Promise<Set<string>> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select("id, sections:form->sections")
    .eq("student_id", clerkId)
    .eq("kind", "practice-set")
    .like("scope", "review:%")
    .neq("scope", scope)
    .eq("form->>grading", "end")
    .is("completed_at", null)
    .limit(100);
  if (error) throw new Error("Saved run could not be loaded");
  const open = (data ?? []) as OpenSet[];
  if (!open.length) return new Set();
  const { data: picks, error: failed } = await db()
    .from("quiz_run_picks")
    .select("run_id")
    .in(
      "run_id",
      open.map((r) => r.id)
    )
    .not("answer", "is", null);
  if (failed) throw new Error("Saved run could not be loaded");
  const begun = new Set(((picks ?? []) as { run_id: string }[]).map((p) => p.run_id));
  return new Set(
    open
      .filter((r) => begun.has(r.id))
      .flatMap((r) => (r.sections ?? []).flatMap((s) => s.questionIds ?? []))
  );
}
