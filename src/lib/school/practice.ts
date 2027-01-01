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
import { readAll, readAllOf, readByIds } from "@/lib/db/read-all";
import { MAX_DIFFICULTY } from "@/lib/plans/catalog";
import { classScope } from "@/lib/play/class-scope";
import { untypedAdmin } from "@/lib/school/db";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { ASSIGNMENT_COLUMNS, type AssignmentRow } from "./homework";
import {
  isLive,
  isWatched,
  mayAnswer,
  overAt,
  settlesIn,
  type Placed,
  type PracticeTimes,
  type Scored,
} from "./practice-rules";
import { oneLine } from "./one-line";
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
  /** Still in the class: work can be sent to them. */
  here: boolean;
}

interface Chair {
  id: string;
  class_id: string;
  joined_at: string;
  removed_at: string | null;
  student: Named | Named[] | null;
}
type Named = { clerk_id: string; first_name: string | null; last_name: string | null };

/** Every seat these classes ever had, in the order they were taken. */
const chairsOf = (classIds: readonly string[]): Promise<Chair[]> =>
  readAllOf<Chair>(classIds, (part, from, to, count) =>
    untypedAdmin()
      .from("school_seats")
      .select(
        "id, class_id, joined_at, removed_at, student:users!school_seats_student_user_id_fkey (clerk_id, first_name, last_name)",
        count
      )
      .in("class_id", part)
      .order("joined_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to)
  );

/**
 * Who a practice counts, each once. While it is on, the class as it sits. Once it is over, the class as it sat
 * when it ended, and whoever began it: a student who leaves later does not change its results, and one who comes
 * later was never in it. Every number about a practice is of these students. Pure.
 */
export function takersOf<T extends Pick<Chair, "joined_at" | "removed_at">>(
  p: PracticeTimes,
  chairs: readonly T[],
  clerkOf: (chair: T) => string | null,
  began: ReadonlySet<string>,
  now: number
): T[] {
  const over = overAt(p);
  const sat = (c: T) =>
    over === null || now < over
      ? !c.removed_at
      : !(Date.parse(c.joined_at) > over) && !(c.removed_at && Date.parse(c.removed_at) < over);
  const by = new Map<string, T>();
  for (const c of chairs) {
    const clerk = clerkOf(c);
    if (!clerk || !(sat(c) || (over !== null && now >= over && began.has(clerk)))) continue;
    // moved away and back they have two seats: the one they sit in now is theirs
    const had = by.get(clerk);
    if (!had || (had.removed_at && !c.removed_at)) by.set(clerk, c);
  }
  return [...by.values()];
}

const personOf = (c: Chair): Named | null =>
  (Array.isArray(c.student) ? c.student[0] : c.student) ?? null;
const clerkOf = (c: Chair): string | null => personOf(c)?.clerk_id ?? null;

/** The students a practice counts, by name as the rest of the portal tells them apart, and their runs of it. */
async function takers(p: PracticeRow): Promise<{ class_: Seated[]; runs: RunRow[] }> {
  const chairs = await chairsOf([p.class_id]);
  const runs = await runsOf(p, [...new Set(chairs.flatMap((c) => clerkOf(c) ?? []))]);
  const began = new Set(runs.map((r) => r.student_id));
  const class_ = toldApart(
    takersOf(p, chairs, clerkOf, began, Date.now()).map((c) => {
      const u = personOf(c)!;
      const name = [u.first_name, u.last_name].filter(Boolean).join(" ").trim() || NO_NAME;
      return {
        seatId: c.id,
        clerkId: u.clerk_id,
        name,
        firstName: u.first_name || name,
        here: !c.removed_at,
      };
    })
  );
  const theirs = new Set(class_.map((x) => x.clerkId));
  return { class_, runs: runs.filter((r) => theirs.has(r.student_id)) };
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
  const { class_, runs } = await takers(p);
  const done = new Map(runs.map((r) => [r.student_id, r.completed_at !== null]));
  // once it has ended, only a student whose one last answer may still come is finishing it
  const still = await finishing(
    p,
    runs.filter((r) => !r.completed_at)
  );
  return class_
    .map(
      (s): Placed => ({
        seatId: s.seatId,
        name: s.name,
        at: done.get(s.clerkId) ? "done" : done.has(s.clerkId) ? "going" : "waiting",
        here: s.here,
        finishing: still.has(s.clerkId),
      })
    )
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** Of the runs not finished as a practice ended, whose last answer may still be taken: nobody's once its moment
 *  is over (settlesIn), and not that of a student who has given theirs. */
async function finishing(p: PracticeRow, open: readonly RunRow[]): Promise<Set<string>> {
  const now = Date.now();
  if (!open.length || !settlesIn(p, now)) return new Set();
  const given = await readByIds(
    open.map((r) => r.id),
    (part) =>
      readAll<{ run_id: string; answered_at: string }>((from, to) =>
        untypedAdmin()
          .from("quiz_run_responses")
          .select("run_id, answered_at")
          .in("run_id", part)
          .gte("answered_at", new Date(overAt(p)!).toISOString())
          .order("id", { ascending: true })
          .range(from, to)
      )
  );
  return new Set(
    open
      .filter((r) =>
        mayAnswer(
          p,
          given.filter((g) => g.run_id === r.id).map((g) => g.answered_at),
          now
        )
      )
      .map((r) => r.student_id)
  );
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
  return oneLine(words, { math: q.subject === "math", most: 260 });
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
  clerkId: string;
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
    takers(p),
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
      clerkId: s.clerkId,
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
  /** How many of the students it counts finished it (takersOf), as its own page says. */
  done: number;
  of: number;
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
    const rows = await readAllOf<AssignmentRow>(classIds, (part, from, to, count) =>
      db
        .from("school_assignments")
        .select(ASSIGNMENT_COLUMNS, count)
        .in("class_id", part)
        .not("practice_started_at", "is", null)
        .is("cancelled_at", null)
        .order("id", { ascending: true })
        .range(from, to)
    );
    const over = rows
      .flatMap((r) => asPractice(r) ?? [])
      .sort((a, b) => Date.parse(b.practice_started_at) - Date.parse(a.practice_started_at))
      .slice(0, PAST_MOST)
      .filter((p) => !isWatched(p, now));
    if (!over.length) return [];
    const scopes = over.map((p) => classScope(p.id));
    const [runs, chairs] = await Promise.all([
      readAll<{ student_id: string; scope: string; completed_at: string | null }>((from, to) =>
        db
          .from("quiz_runs")
          .select("student_id, scope, completed_at")
          .eq("kind", "practice-set")
          .in("scope", scopes)
          .order("id", { ascending: true })
          .range(from, to)
      ),
      chairsOf([...new Set(over.map((p) => p.class_id))]),
    ]);
    return over.flatMap((row) => {
      const mine = runs.filter((r) => r.scope === classScope(row.id));
      const began = new Set(mine.map((r) => r.student_id));
      const class_ = takersOf(
        row,
        chairs.filter((c) => c.class_id === row.class_id),
        clerkOf,
        began,
        now
      ).map(clerkOf);
      const finished = new Set(mine.flatMap((r) => (r.completed_at ? r.student_id : [])));
      return class_.some((c) => began.has(c!))
        ? [{ row, done: class_.filter((c) => finished.has(c!)).length, of: class_.length }]
        : [];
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
