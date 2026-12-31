import "server-only";
/*
 * A practice a teacher starts in class (founder, 2026-12-30): the whole class does the same questions at
 * once, the teacher sees who has started and who is done, and then goes over the questions by accuracy.
 * It is a school_assignments row with practice_started_at, so a student's run of it is any shared work's
 * (src/lib/play/server/class-work.ts). It is on nobody's homework list once its time is over.
 *
 * The caller has checked that the class is the viewer's (classForMember).
 */
import { loadAdmittedByIds } from "@/lib/assembler/bank";
import { reviewOf } from "@/lib/assembler/run-view";
import {
  toCatalogStudentQuestion,
  type CatalogDeliverySnapshot,
} from "@/lib/catalog-practice/delivery-contract";
import { readAll, readByIds } from "@/lib/db/read-all";
import { MAX_DIFFICULTY } from "@/lib/plans/catalog";
import { classScope } from "@/lib/play/class-scope";
import { untypedAdmin } from "@/lib/school/db";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { ASSIGNMENT_COLUMNS, type AssignmentRow } from "./homework";
import { isLive, isWatched, type Placed, type Scored } from "./practice-rules";
import { NO_NAME, toldApart } from "./roster";
import { target72 } from "./skills72";

export type PracticeRow = AssignmentRow & {
  question_ids: string[];
  practice_started_at: string;
  practice_minutes: number;
};

const asPractice = (row: unknown): PracticeRow | null => {
  const a = row as AssignmentRow | null;
  return a?.practice_started_at && a.practice_minutes && a.question_ids?.length
    ? (a as PracticeRow)
    : null;
};

/** One practice of a class, live or over. */
export async function practiceOf(classId: string, id: string): Promise<PracticeRow | null> {
  const { data, error } = await untypedAdmin()
    .from("school_assignments")
    .select(ASSIGNMENT_COLUMNS)
    .eq("id", id)
    .eq("class_id", classId)
    .is("cancelled_at", null)
    .maybeSingle();
  if (error) throw error;
  return asPractice(data);
}

/** The practice of a class its teacher has not ended: its time may be up. */
export async function openPractice(classId: string): Promise<PracticeRow | null> {
  const { data, error } = await untypedAdmin()
    .from("school_assignments")
    .select(ASSIGNMENT_COLUMNS)
    .eq("class_id", classId)
    .not("practice_started_at", "is", null)
    .is("practice_ended_at", null)
    .is("cancelled_at", null)
    .limit(1);
  if (error) throw error;
  return asPractice(data?.[0] ?? null);
}

interface Seated {
  seatId: string;
  clerkId: string;
  name: string;
  firstName: string;
}

/** The class by name, as the rest of the portal tells its students apart. */
async function seated(classId: string): Promise<Seated[]> {
  type U = { clerk_id: string; first_name: string | null; last_name: string | null };
  const rows = await readAll<{ id: string; student: U | U[] | null }>((from, to) =>
    untypedAdmin()
      .from("school_seats")
      .select(
        "id, joined_at, student:users!school_seats_student_user_id_fkey (clerk_id, first_name, last_name)"
      )
      .eq("class_id", classId)
      .is("removed_at", null)
      .order("joined_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to)
  );
  return toldApart(
    rows.flatMap((r) => {
      const u = Array.isArray(r.student) ? r.student[0] : r.student;
      if (!u) return [];
      const name = [u.first_name, u.last_name].filter(Boolean).join(" ").trim() || NO_NAME;
      return [{ seatId: r.id, clerkId: u.clerk_id, name, firstName: u.first_name || name }];
    })
  );
}

type RunRow = { id: string; student_id: string; completed_at: string | null };

/** Each student's run of it. */
const runsOf = (p: PracticeRow, clerkIds: readonly string[]): Promise<RunRow[]> =>
  readByIds(clerkIds, (part) =>
    readAll<RunRow>((from, to) =>
      untypedAdmin()
        .from("quiz_runs")
        .select("id, student_id, completed_at")
        .in("student_id", part)
        .eq("kind", "practice-set")
        .eq("scope", classScope(p.id))
        .order("id", { ascending: true })
        .range(from, to)
    )
  );

/** Who has not started, who is in it and who is done, by name. */
export async function placesIn(p: PracticeRow): Promise<Placed[]> {
  const class_ = await seated(p.class_id);
  const runs = await runsOf(
    p,
    class_.map((s) => s.clerkId)
  );
  const done = new Map(runs.map((r) => [r.student_id, r.completed_at !== null]));
  return class_
    .map(
      (s): Placed => ({
        seatId: s.seatId,
        name: s.name,
        at: done.get(s.clerkId) ? "done" : done.has(s.clerkId) ? "going" : "waiting",
      })
    )
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

export interface PracticeQuestion extends Scored {
  id: string;
  /** What tells it from the others in a list: what it asks, or how its passage begins. */
  line: string;
  /** How many picked each choice, by its letter. */
  picks: Record<string, number>;
  question: StudentQuizQuestion;
  review: StudentQuizReview;
}

/** A question's words for its row in the list, on one line. Reading questions all ask much the same thing, so
 *  theirs is how the passage begins. Pure. */
export function lineOf(
  q: Pick<StudentQuizQuestion, "subject" | "question_text"> & {
    passage?: string | null;
    passage_a?: string | null;
  }
): string {
  const words = (q.subject === "reading" && (q.passage || q.passage_a)) || q.question_text;
  return words
    .replace(/\$\$/g, "$")
    .replace(/\s*\n\s*/g, " ")
    .trim()
    .slice(0, 260);
}

type Answer = {
  run_id: string;
  question_id: string;
  student_answer: string;
  is_correct: boolean;
};

/** One student's own result in a practice. */
export interface StudentMark {
  seatId: string;
  right: number;
  asked: number;
  done: boolean;
}

/** Every question of it, with how the class did, and how each student did: everyone's answers count, finished
 *  or not. */
export async function resultsOf(
  p: PracticeRow
): Promise<{ questions: PracticeQuestion[]; students: StudentMark[] }> {
  const [bank, { class_, runs }] = await Promise.all([
    loadAdmittedByIds(p.question_ids, MAX_DIFFICULTY, false, { separate: false }),
    seated(p.class_id).then(async (class_) => ({
      class_,
      runs: await runsOf(
        p,
        class_.map((s) => s.clerkId)
      ),
    })),
  ]);
  const answers: Answer[] = [];
  for (let i = 0; i < runs.length; i += 60) {
    const ids = runs.slice(i, i + 60).map((r) => r.id);
    answers.push(
      ...(await readAll<Answer>((from, to) =>
        untypedAdmin()
          .from("quiz_run_responses")
          .select("run_id, question_id, student_answer, is_correct")
          .in("run_id", ids)
          .order("run_id", { ascending: true })
          .order("ordinal", { ascending: true })
          .range(from, to)
      ))
    );
  }
  const questions = p.question_ids.flatMap((id, i) => {
    const snap: CatalogDeliverySnapshot | undefined = bank.snapshots.get(id);
    if (!snap) return [];
    const mine = answers.filter((a) => a.question_id === id);
    const picks: Record<string, number> = {};
    for (const a of mine) {
      const letter = a.student_answer.trim().toUpperCase();
      picks[letter] = (picks[letter] ?? 0) + 1;
    }
    const question = toCatalogStudentQuestion(snap);
    const correct = snap.answer.correctAnswer;
    return [
      {
        id,
        no: i + 1,
        asked: mine.length,
        right: mine.filter((a) => a.is_correct).length,
        line: lineOf(question),
        picks: question.answer_choices?.length ? picks : {},
        question,
        // as if the right answer were given, so the screen marks that one and no other
        review: reviewOf(snap, { questionId: id, isCorrect: true, studentAnswer: correct }),
      },
    ];
  });
  const students = class_.map((s) => {
    const run = runs.find((r) => r.student_id === s.clerkId);
    const mine = run ? answers.filter((a) => a.run_id === run.id) : [];
    return {
      seatId: s.seatId,
      right: mine.filter((a) => a.is_correct).length,
      asked: mine.length,
      done: !!run?.completed_at,
    };
  });
  return { questions, students };
}

/** The homework that sent a practice's questions to those who had not finished it, or null. */
export async function restOf(p: PracticeRow): Promise<{ dueOn: string } | null> {
  const { data, error } = await untypedAdmin()
    .from("school_assignments")
    .select(ASSIGNMENT_COLUMNS)
    .eq("class_id", p.class_id)
    .gte("created_at", p.created_at)
    .is("practice_started_at", null)
    .is("cancelled_at", null)
    .not("student_user_ids", "is", null)
    .not("question_ids", "is", null);
  if (error) throw error;
  const same = ((data ?? []) as AssignmentRow[]).find(
    (a) => a.question_ids!.join() === p.question_ids.join()
  );
  return same ? { dueOn: same.due_on } : null;
}

/** A practice that is over, for the homework a class has behind it. */
export interface PastPractice {
  row: PracticeRow;
  done: number;
}

/** How many past practices the homework page lists. */
const PAST_MOST = 30;

/** The latest practices of these classes that are over and that somebody took part in, the last one first. None
 *  when they can't be read: the homework around them still opens. */
export async function pastPractices(
  classIds: readonly string[],
  now = Date.now()
): Promise<PastPractice[]> {
  if (!classIds.length) return [];
  try {
    const db = untypedAdmin();
    const rows = await readByIds(classIds, (part) =>
      readAll<AssignmentRow>((from, to) =>
        db
          .from("school_assignments")
          .select(ASSIGNMENT_COLUMNS)
          .in("class_id", part)
          .not("practice_started_at", "is", null)
          .is("cancelled_at", null)
          .order("id", { ascending: true })
          .range(from, to)
      )
    );
    const over = rows
      .flatMap((r) => asPractice(r) ?? [])
      .sort((a, b) => Date.parse(b.practice_started_at) - Date.parse(a.practice_started_at))
      .slice(0, PAST_MOST)
      .filter((p) => !isWatched(p, now));
    if (!over.length) return [];
    const scopes = over.map((p) => classScope(p.id));
    const runs = await readAll<{ scope: string; completed_at: string | null }>((from, to) =>
      db
        .from("quiz_runs")
        .select("scope, completed_at")
        .eq("kind", "practice-set")
        .in("scope", scopes)
        .order("id", { ascending: true })
        .range(from, to)
    );
    return over.flatMap((row) => {
      const mine = runs.filter((r) => r.scope === classScope(row.id));
      return mine.length ? [{ row, done: mine.filter((r) => r.completed_at).length }] : [];
    });
  } catch (e) {
    console.error("[school] past practices not read", e);
    return [];
  }
}

/** What a student's portal is told of the practice their class is in. */
export interface LivePractice {
  id: string;
  className: string;
  skillId: string;
  /** Time left, in ms, as the server counts it. */
  left: number;
  /** They have finished it. */
  done: boolean;
}

/** The practice a student's class is in now, or null: the latest to start, when two classes are in one. */
export async function livePracticeFor(
  clerkId: string,
  now = Date.now()
): Promise<LivePractice | null> {
  const db = untypedAdmin();
  const { data: user, error } = await db
    .from("users")
    .select(
      "id, school_seats!school_seats_student_user_id_fkey(class_id, removed_at, class:school_classes!school_seats_class_id_fkey(id, name, archived_at))"
    )
    .eq("clerk_id", clerkId)
    .maybeSingle();
  if (error) throw error;
  type C = { id: string; name: string; archived_at: string | null };
  const seats = (user?.school_seats ?? []) as {
    removed_at: string | null;
    class: C | C[] | null;
  }[];
  const classes = new Map(
    seats.flatMap((s) => {
      const c = Array.isArray(s.class) ? s.class[0] : s.class;
      return c && !s.removed_at && !c.archived_at ? [[c.id, c.name] as const] : [];
    })
  );
  if (!classes.size) return null;
  const { data: rows, error: unread } = await db
    .from("school_assignments")
    .select(ASSIGNMENT_COLUMNS)
    .in("class_id", [...classes.keys()])
    .not("practice_started_at", "is", null)
    .is("practice_ended_at", null)
    .is("cancelled_at", null)
    .order("practice_started_at", { ascending: false })
    .limit(20);
  if (unread) throw unread;
  const p = (rows ?? []).map(asPractice).find((x) => x && isLive(x, now));
  const skillId = p?.target_id ? target72(p.target_id) : null;
  if (!p || !skillId) return null;
  const [run] = await runsOf(p, [clerkId]);
  return {
    id: p.id,
    className: classes.get(p.class_id)!,
    skillId,
    left: Date.parse(p.practice_started_at) + p.practice_minutes * 60_000 - now,
    done: !!run?.completed_at,
  };
}
