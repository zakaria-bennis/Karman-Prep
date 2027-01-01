import "server-only";
/*
 * Takes questions out of the bank. One nobody has answered goes to Rejected, with a copy that can be put back. One
 * that students have answered cannot be deleted: their answers point at it, and the database refuses. It is
 * archived instead, so no student gets it again and every past quiz still shows it. One that was reported is archived
 * too: a report goes with its question, and its page would be gone. One in a practice exam stays:
 * an exam with a missing question does not start (src/lib/exams/questions.ts unservableIds). Holding a question back
 * takes it from students too, so it keeps to the same rule (holdBack).
 */
import { readAll, readByIds } from "@/lib/db/read-all";
import { isQuestionId } from "@/lib/admin/question-list";
import { softRejectQuestion } from "@/lib/supabase/queries/quiz/rejected";
import type { ImportFlagType } from "@/types/quiz";
import { logByClerk } from "./portal/act-log";
import { adb } from "./portal/db";

/** The database's own code for "something still points at this row". */
const POINTED_AT = "23503";

export interface TakenOut {
  /** Out of the bank now, whether this press took them out or they were gone already. */
  done: string[];
  binned: number;
  archived: number;
  /** What happened, in words for the screen. */
  say: string;
}

const pointedAt = (err: unknown) => (err as { code?: unknown } | null)?.code === POINTED_AT;

const EXAM_STAYS = "It stays. It is in a practice exam, and the exam can’t start without it.";
const examStay = (n: number) =>
  `${n} ${n === 1 ? "stays: it is" : "stay: they are"} in a practice exam.`;

/** The ones a practice exam holds. Throws when that could not be read: nothing leaves on a guess. */
async function inPracticeExam(ids: readonly string[]): Promise<Set<string>> {
  const exam = await adb().from("exam_form_items").select("question_id").in("question_id", ids);
  if (exam.error) throw exam.error;
  return new Set((exam.data ?? []).map((r) => String(r.question_id)));
}

/** Where a question is reported: by a student, by an admin in the portal, and for the import team. */
const REPORTS = ["flagged_questions", "generated_question_reports", "question_import_flags"];

/** The ones somebody reported, dealt with or not. Throws when that could not be read. */
async function reported(ids: readonly string[]): Promise<Set<string>> {
  const all = await Promise.all(
    REPORTS.map((table) => adb().from(table).select("question_id").in("question_id", ids))
  );
  for (const { error } of all) if (error) throw error;
  return new Set(all.flatMap(({ data }) => (data ?? []).map((r) => String(r.question_id))));
}

async function archive(id: string): Promise<void> {
  const { error } = await adb()
    .from("quiz_questions")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id)
    .is("archived_at", null);
  if (error) throw error;
}

export async function rejectQuestions(
  raw: readonly string[],
  by: { clerkId: string; reason?: string }
): Promise<TakenOut> {
  const ids = [...new Set(raw)];
  const [inExam, told] = await Promise.all([inPracticeExam(ids), reported(ids)]);
  const done: string[] = [];
  let binned = 0;
  const kept: string[] = [];
  await Promise.all(
    ids.map(async (id) => {
      if (inExam.has(id)) return;
      try {
        if (!told.has(id)) {
          const out = { rejectedByUserId: by.clerkId, reason: by.reason };
          if ((await softRejectQuestion(id, out)).rejected) binned++;
        } else {
          await archive(id);
          kept.push(id);
        }
        done.push(id);
      } catch (err) {
        try {
          if (!pointedAt(err)) throw err;
          await archive(id);
          kept.push(id);
          done.push(id);
        } catch (why) {
          console.error("[admin] could not reject", id, (why as { message?: string })?.message);
        }
      }
    })
  );
  // the page that pressed writes one line for the whole press, with its question when there was one: of several, each
  // archived one is written too, or nobody could say later which they were (archivedRejects)
  const why = by.reason ? `. Why: ${by.reason}` : "";
  if (ids.length > 1)
    await Promise.all(
      kept.map((id) =>
        logByClerk(by.clerkId, "question deleted", `question:${id}`, `Archived 1 question${why}`)
      )
    );
  return {
    done,
    binned,
    archived: kept.length,
    say: words(ids.length, done.length, kept.length, inExam.size, told),
  };
}

export interface ArchivedReject {
  id: string;
  text: string | null;
  /** When it was rejected. */
  at: string;
  why: string | null;
}

/** Rejected questions that were archived, since students answered or reported them, and are archived still: the newest
 *  rejected first. The bank keeps no note of why one is archived, so they are found by the lines in the log. */
export async function archivedRejects(): Promise<ArchivedReject[]> {
  const lines = await readAll<{ subject: string; words: string; at: string }>((from, to) =>
    adb()
      .from("admin_activity")
      .select("subject, words, at")
      .eq("action", "question deleted")
      .like("words", "Archived%")
      .order("at", { ascending: false })
      .order("id")
      .range(from, to)
  );
  const last = new Map<string, (typeof lines)[number]>();
  for (const l of lines) {
    const id = l.subject.slice("question:".length);
    if (isQuestionId(id) && !last.has(id)) last.set(id, l);
  }
  const still = new Map(
    (
      await readByIds([...last.keys()], async (some) => {
        const { data, error } = await adb()
          .from("quiz_questions")
          .select("id, question_text")
          .in("id", some)
          .not("archived_at", "is", null);
        if (error) throw error;
        return (data ?? []) as { id: string; question_text: string | null }[];
      })
    ).map((q) => [q.id, q.question_text])
  );
  return [...last].flatMap(([id, l]) =>
    still.has(id)
      ? [
          {
            id,
            text: still.get(id) ?? null,
            at: l.at,
            why: l.words.split(". Why: ").slice(1).join(". Why: ") || null,
          },
        ]
      : []
  );
}

/** `done` counts the archived ones too. */
function words(
  asked: number,
  done: number,
  archived: number,
  exam: number,
  told: ReadonlySet<string>
): string {
  if (asked === 1) {
    if (exam) return EXAM_STAYS;
    if (!done) return "That did not go through. Try again.";
    if (archived && told.size)
      return "Archived. It was reported, so it is kept with its report, but no student gets it again. You can bring it back from Rejected.";
    return archived
      ? "Archived. Students have answered it, so it can’t be deleted, but no student gets it again. You can bring it back from Rejected."
      : "Rejected. You can put it back from Rejected.";
  }
  const binned = done - archived;
  const failed = asked - done - exam;
  return [
    binned && `${binned} rejected. You can put ${binned === 1 ? "it" : "them"} back from Rejected.`,
    archived &&
      `${archived} archived, because students have answered ${told.size ? "or reported " : ""}${archived === 1 ? "it. It is" : "them. They are"} in Rejected too.`,
    exam && examStay(exam),
    failed && `${failed} did not go through. Try again.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** An archived question back in the bank. Students can get it again if it was accepted. */
export async function bringBackQuestion(id: string): Promise<void> {
  const { error } = await adb().from("quiz_questions").update({ archived_at: null }).eq("id", id);
  if (error) throw error;
}

export interface HeldBack {
  /** Held back now: no student gets these until they are made live again. */
  held: string[];
  /** What happened, in words for the screen. */
  say: string;
}

/** "Needs a look": the one of the two kinds the database takes (20260514002443) that fits a person's own flag. */
const NEEDS_A_LOOK: ImportFlagType = "partial_emit";

/** Holds questions back for a look: they stay in the bank, and no student gets them. */
export async function holdBack(raw: readonly string[], why: { reason: string }): Promise<HeldBack> {
  const ids = [...new Set(raw)];
  const inExam = await inPracticeExam(ids);
  const free = ids.filter((id) => !inExam.has(id));
  let held: string[] = [];
  if (free.length) {
    const { data, error } = await adb()
      .from("quiz_questions")
      .update({
        import_status: "needs_review",
        import_flag_type: NEEDS_A_LOOK,
        import_flag_reason: why.reason,
        updated_at: new Date().toISOString(),
      })
      .in("id", free)
      .select("id");
    if (error) throw error;
    held = (data ?? []).map((r) => String(r.id));
  }
  return { held, say: heldWords(ids.length, held.length, inExam.size) };
}

function heldWords(asked: number, held: number, exam: number): string {
  if (asked === 1) {
    if (exam) return EXAM_STAYS;
    return held
      ? "Held back. No student gets it while it is held back."
      : "That question is not here anymore.";
  }
  const gone = asked - held - exam;
  const them = held === 1 ? "it" : "them";
  return [
    held &&
      `${held} held back. No student gets ${them} while ${held === 1 ? "it is" : "they are"} held back.`,
    exam && examStay(exam),
    gone && `${gone} ${gone === 1 ? "is" : "are"} not here anymore.`,
  ]
    .filter(Boolean)
    .join(" ");
}
