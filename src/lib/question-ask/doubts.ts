import "server-only";
/*
 * "This looks wrong" under one of the tutor's answers (founder, 2026-12-24), as it is kept: ai_answer_reports,
 * from the press to what the founder decided, and question_corrections, what is right about a question when
 * the tutor had it wrong. The notes taken from a doubted answer wait inside its report (`taken`), so the
 * plan, the Daily 10 and the tutor go without them until he has looked. The press is in ./looks-wrong.ts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { untypedAdmin } from "@/lib/school/db";
import { keepNotes, takeBack, userIdOf, type TakenNote } from "@/lib/student-memory/store";

type Db = SupabaseClient;
const REPORTS = "ai_answer_reports";
const DAY = 86_400_000;
/** A decided report is kept this long, then deleted. What is right about the question stays. */
const KEPT_DAYS = 90;
/** As many things as the tutor is told are right about one question, the latest first. */
const TOLD_MOST = 3;

export type Doubt = {
  /** The student's sign-in id. */
  studentId: string;
  /** The bank's question, or the one a remix was made from. */
  questionId: string;
  remixId: string | null;
  skillId: string | null;
  /** The order this student had the choices in (quiz/shuffle.ts). */
  seed: string | null;
  asked: string;
  reply: string;
};

/** Keeps the report and sets aside what was noted from that question. The same answer twice is one report.
 *  Throws when the report could not be kept. */
export async function keepDoubt(
  d: Doubt,
  userId: string | null,
  db: Db = untypedAdmin()
): Promise<void> {
  const { data, error } = await db
    .from(REPORTS)
    .insert({
      student_id: d.studentId,
      question_id: d.questionId,
      remix_id: d.remixId,
      skill_id: d.skillId,
      seed: d.seed,
      asked: d.asked,
      reply: d.reply,
    })
    .select("id")
    .single();
  if (error?.code === "23505") return;
  if (error) throw new Error(error.message);
  if (!userId) return;
  try {
    const taken = await takeBack(userId, d.questionId, db);
    if (!taken.length) return;
    const kept = await db
      .from(REPORTS)
      .update({ taken })
      .eq("id", (data as { id: string }).id);
    if (kept.error) throw new Error(kept.error.message);
  } catch (e) {
    console.error("[question-ask] notes were not set aside:", (e as Error).message);
  }
}

/** One of this student's answers on this question waits to be checked. Unread counts as yes: a note less
 *  does no harm, a wrong one does. */
export async function doubted(
  studentId: string,
  questionId: string,
  db: Db = untypedAdmin()
): Promise<boolean> {
  const { data, error } = await db
    .from(REPORTS)
    .select("id")
    .eq("student_id", studentId)
    .eq("question_id", questionId)
    .eq("state", "waiting")
    .limit(1);
  return !!error || (data ?? []).length > 0;
}

/** What the tutor is told is right about this question, because it once had it wrong. A choice is named by the
 *  question's own letter. */
export async function rightThingsOn(
  questionId: string,
  db: () => Db = untypedAdmin
): Promise<string[]> {
  try {
    const { data, error } = await db()
      .from("question_corrections")
      .select("words")
      .eq("question_id", questionId)
      .order("created_at", { ascending: false })
      .limit(TOLD_MOST);
    if (error) throw new Error(error.message);
    return ((data ?? []) as { words: string }[]).map(
      (c) =>
        `CHECKED BY KARMAN'S TEAM: an earlier answer of yours on this question was wrong. This is right, and it settles the matter (a lone choice letter in it may be from another order: go by the words): ${c.words}`
    );
  } catch (e) {
    console.error("[question-ask] corrections could not be read:", (e as Error).message);
    return [];
  }
}

/** What the student is told once, under the next explanation they open. */
export type Verdict = {
  id: string;
  asked: string;
  karmanWas: "wrong" | "right";
  words: string | null;
};

export async function verdictsFor(
  studentId: string,
  db: () => Db = untypedAdmin
): Promise<Verdict[]> {
  try {
    const { data, error } = await db()
      .from(REPORTS)
      .select("id, asked, state, words")
      .eq("student_id", studentId)
      .neq("state", "waiting")
      .is("told_at", null)
      .order("decided_at")
      .limit(3);
    if (error) throw new Error(error.message);
    type Row = { id: string; asked: string; state: "wrong" | "right"; words: string | null };
    return ((data ?? []) as Row[]).map(({ id, asked, state, words }) => ({
      id,
      asked,
      karmanWas: state,
      words,
    }));
  } catch (e) {
    console.error("[question-ask] decided reports could not be read:", (e as Error).message);
    return [];
  }
}

/** The student has seen them. Only their own are touched. */
export async function sawVerdicts(
  studentId: string,
  ids: string[],
  db: Db = untypedAdmin()
): Promise<void> {
  const { error } = await db
    .from(REPORTS)
    .update({ told_at: new Date().toISOString() })
    .eq("student_id", studentId)
    .in("id", ids)
    .is("told_at", null);
  if (error) throw new Error(error.message);
}

/**
 * The founder has looked. Karman was wrong: what is right goes to the tutor for good, and what was set aside
 * is never used. Karman was right: the notes return. Everything before the last step can be done twice with
 * no harm, so a press that fails halfway is pressed again. False when it was decided already.
 */
export async function decideDoubt(
  id: string,
  karmanWas: "wrong" | "right",
  words: {
    /** As he wrote them, for that student. */
    student: string | null;
    /** Naming a choice by the question's own letter, for the tutor. */
    tutor: string | null;
  },
  by: string,
  db: Db = untypedAdmin()
): Promise<boolean> {
  const { data, error } = await db
    .from(REPORTS)
    .select("student_id, question_id, remix_id, taken")
    .eq("id", id)
    .eq("state", "waiting")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return false;
  const r = data as {
    student_id: string;
    question_id: string;
    remix_id: string | null;
    taken: TakenNote[];
  };
  if (karmanWas === "wrong") {
    const told = await db.from("question_corrections").upsert({
      report_id: id,
      question_id: r.remix_id ?? r.question_id,
      words: words.tutor,
      made_by: by,
    });
    if (told.error) throw new Error(told.error.message);
  } else if (r.taken.length) {
    const userId = await userIdOf(r.student_id, db);
    if (userId)
      for (const { source, ...note } of r.taken)
        await keepNotes(userId, source, r.question_id, [note], db);
  }
  const done = await db
    .from(REPORTS)
    .update({
      state: karmanWas,
      words: words.student,
      decided_by: by,
      decided_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("state", "waiting");
  if (done.error) throw new Error(done.error.message);
  return true;
}

/** The daily job (/api/cron/sync-sat-dates). */
export async function dropOldDoubts(db: Db, now = Date.now()): Promise<void> {
  const { error } = await db
    .from(REPORTS)
    .delete()
    .lt("decided_at", new Date(now - KEPT_DAYS * DAY).toISOString());
  if (error) throw new Error(error.message);
}
