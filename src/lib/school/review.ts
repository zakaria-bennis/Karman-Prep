import "server-only";
/*
 * What a class missed on one piece of its homework, down to the question: for each student who finished
 * it, each question right or missed; and each missed question with who missed it and what they picked.
 * For a full-length test: each student's score, and how much of each Domain the class got right. A
 * test's own questions are never shown here: students still sit it.
 *
 * Only the work the teacher assigned is read, in the one set that finished it. What a student practices
 * on their own stays theirs: the class page shows it as skills, never as questions. The caller has
 * checked that the class is the viewer's (classForMember), and passes that class's students.
 */
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import type { Sample } from "@/app/dashboard/student/_portal/mistakeLogData";
import { readAllWords } from "@/lib/assembler/run-questions";
import { sourceOfAnswer, QUESTION_ORIGIN } from "@/lib/assembler/variant-source";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { readAll, readByIds } from "@/lib/db/read-all";
import { scoredResult } from "@/lib/exams/scored-result";
import type { ExamResult } from "@/lib/exams/result";
import { questionsOfRow } from "@/lib/portal/mistakes";
import { sampleOf } from "@/lib/portal/mistake-sample";
import { untypedAdmin } from "@/lib/school/db";
import { finishedRuns, isShared, matches, type AssignmentRow } from "./homework";
import type { RosterStudent } from "./roster";

export interface ReviewQuestion {
  id: string;
  math: boolean;
  /** Its skill's name, on work that covers more than one. */
  skill: string | null;
  sample: Sample;
  /** How many students had it, and who missed it (`picked` counts choices from 0; -1 is typed). */
  asked: number;
  missed: { seatId: string; picked: number; given: string }[];
}

export interface ReviewStudent {
  seatId: string;
  right: number;
  /** Each question in the order it was asked. */
  marks: { question: string; right: boolean }[];
}

export interface Review {
  students: ReviewStudent[];
  /** The missed questions, the most missed first. */
  questions: ReviewQuestion[];
  /** Seats with the work begun and not finished. */
  started: string[];
}

/** The most missed questions sent with their words, so the page stays light. */
const MOST_QUESTIONS = 40;

type RunRow = {
  id: string;
  student_id: string;
  kind: string;
  scope: string | null;
  completed_at: string | null;
};
type AnswerRow = {
  question_id: string;
  student_answer: string;
  is_correct: boolean;
  ordinal: number;
} & Parameters<typeof sourceOfAnswer>[0];
type FullRow = {
  id: string;
  started_at: string;
  snapshots: unknown;
  cards?: unknown;
  quiz_run_responses: AnswerRow[];
};

const isCopy = (x: unknown): x is CatalogDeliverySnapshot =>
  !!x && typeof x === "object" && "student" in x && "answer" in x;

/** The seat of each student by the account id their work is stored under. */
async function seatsByClerk(students: readonly RosterStudent[]): Promise<Map<string, string>> {
  const users = await readByIds(
    students.map((s) => s.userId),
    async (part) => {
      const { data, error } = await untypedAdmin()
        .from("users")
        .select("id, clerk_id")
        .in("id", part);
      if (error) throw error;
      return (data ?? []) as { id: string; clerk_id: string }[];
    }
  );
  const seat = new Map(students.map((s) => [s.userId, s.seatId]));
  return new Map(users.map((u) => [u.clerk_id, seat.get(u.id)!]));
}

export async function loadReview(
  a: AssignmentRow,
  students: readonly RosterStudent[]
): Promise<Review> {
  const none: Review = { students: [], questions: [], started: [] };
  if (a.kind === "full_length_test" || !students.length) return none;
  const supabase = untypedAdmin();
  const seatOf = await seatsByClerk(students);
  const runs = (
    await readByIds([...seatOf.keys()], (part) =>
      readAll<RunRow>((from, to) =>
        supabase
          .from("quiz_runs")
          .select("id, student_id, kind, scope, completed_at")
          .in("student_id", part)
          .eq("kind", a.kind === "domain_quiz" && !isShared(a) ? "domain-quiz" : "practice-set")
          .or(`completed_at.gte.${a.created_at},completed_at.is.null`)
          .order("id", { ascending: true })
          .range(from, to)
      )
    )
  ).filter((r) => matches(a, finishedRuns([r])[0]));
  // the set that finished it: the first one done after it was assigned
  const first = new Map<string, RunRow>();
  const open: RunRow[] = [];
  for (const r of runs) {
    if (!r.completed_at) {
      open.push(r);
      continue;
    }
    const had = first.get(r.student_id);
    if (!had || r.completed_at < had.completed_at!) first.set(r.student_id, r);
  }
  // a set is made ready before Start, so an open one is begun only with an answer in it
  const answered = new Set(
    (
      await readByIds(
        open.map((r) => r.id),
        (part) =>
          readAll<{ run_id: string }>((from, to) =>
            supabase
              .from("quiz_run_responses")
              .select("run_id")
              .in("run_id", part)
              .order("id", { ascending: true })
              .range(from, to)
          )
      )
    ).map((r) => r.run_id)
  );
  const begun = new Set(open.filter((r) => answered.has(r.id)).map((r) => r.student_id));
  const ids = [...first.values()].map((r) => r.id);
  const full: FullRow[] = [];
  for (let i = 0; i < ids.length; i += 60) {
    const { data, error } = await supabase
      .from("quiz_runs")
      .select(
        `id, started_at, snapshots:answered_snapshots, cards:answered_cards, quiz_run_responses(question_id, student_answer, is_correct, ordinal, ${QUESTION_ORIGIN})`
      )
      .in("id", ids.slice(i, i + 60));
    if (error) throw error;
    full.push(
      ...(await readAllWords(supabase, ((data ?? []) as unknown as FullRow[]).map(questionsOfRow)))
    );
  }
  const byRun = new Map(full.map((f) => [f.id, f]));

  const copies = new Map<string, CatalogDeliverySnapshot>();
  const asked = new Map<string, number>();
  const missed = new Map<string, { seatId: string; given: string }[]>();
  const sources = new Map<string, string>();
  const out: ReviewStudent[] = [];
  for (const [clerk, run] of first) {
    const f = byRun.get(run.id);
    const seatId = seatOf.get(clerk);
    if (!f || !seatId) continue;
    for (const x of Array.isArray(f.snapshots) ? f.snapshots : [])
      if (isCopy(x)) copies.set(x.student.id, x);
    const answers = [...(f.quiz_run_responses ?? [])].sort((x, y) => x.ordinal - y.ordinal);
    for (const r of answers) {
      asked.set(r.question_id, (asked.get(r.question_id) ?? 0) + 1);
      sources.set(r.question_id, sourceOfAnswer(r));
      if (!r.is_correct)
        missed.set(r.question_id, [
          ...(missed.get(r.question_id) ?? []),
          { seatId, given: r.student_answer },
        ]);
    }
    out.push({
      seatId,
      right: answers.filter((r) => r.is_correct).length,
      marks: answers.map((r) => ({ question: r.question_id, right: r.is_correct })),
    });
  }
  const most = [...missed.entries()]
    .filter(([id]) => copies.has(id))
    .sort(
      ([x, a1], [y, b1]) =>
        b1.length - a1.length || b1.length / asked.get(y)! - a1.length / asked.get(x)!
    )
    .slice(0, MOST_QUESTIONS);
  const skills =
    a.kind === "domain_quiz"
      ? await loadSkill72OfQuestions(
          supabase,
          most.map(([id]) => sources.get(id)!)
        )
      : new Map<string, string>();
  return {
    students: out,
    started: [...begun].filter((c) => !first.has(c)).map((c) => seatOf.get(c)!),
    questions: most.map(([id, who]) => {
      const copy = copies.get(id)!;
      const letters = [...(copy.student.answer_choices ?? [])].map((c) => String(c.letter)).sort();
      return {
        id,
        math: copy.student.subject === "math",
        skill: skills.get(sources.get(id)!) ?? null,
        sample: sampleOf(copy, ""),
        asked: asked.get(id)!,
        missed: who.map((w) => ({
          ...w,
          picked: letters.length ? letters.indexOf(w.given.trim().toUpperCase()) : -1,
        })),
      };
    }),
  };
}

export interface TestReview {
  students: { seatId: string; total: number; reading: number; math: number }[];
  /** The class on each Domain: right answers out of all asked, everyone who finished together. */
  domains: { name: string; math: boolean; right: number; total: number }[];
}

/** How a class did on the full-length test it was assigned. */
export async function loadTestReview(
  a: AssignmentRow,
  students: readonly RosterStudent[]
): Promise<TestReview> {
  const none: TestReview = { students: [], domains: [] };
  if (a.kind !== "full_length_test" || !students.length) return none;
  const seatOf = await seatsByClerk(students);
  const rows = await readByIds([...seatOf.keys()], (part) =>
    readAll<{
      student_id: string;
      completed_at: string;
      result: ExamResult | null;
    }>((from, to) =>
      untypedAdmin()
        .from("exam_sittings")
        .select("student_id, completed_at, result")
        .in("student_id", part)
        .gte("completed_at", a.created_at)
        .order("completed_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    )
  );
  const domains = new Map<string, TestReview["domains"][number]>();
  const seen = new Set<string>();
  const out: TestReview["students"] = [];
  for (const r of rows) {
    if (seen.has(r.student_id)) continue;
    seen.add(r.student_id);
    // a result missing a section reads as not yet scored, as it does in the student's own portal
    const x = scoredResult(r.result, {
      form: r.result?.form ?? null,
      at: r.completed_at,
      where: "school",
    });
    if (!x) continue;
    out.push({
      seatId: seatOf.get(r.student_id)!,
      total: x.total,
      reading: x.reading.score,
      math: x.math.score,
    });
    for (const [part, math] of [
      [x.reading, false],
      [x.math, true],
    ] as const)
      for (const d of part.domains ?? []) {
        const had = domains.get(d.name) ?? { name: d.name, math, right: 0, total: 0 };
        domains.set(d.name, { ...had, right: had.right + d.right, total: had.total + d.total });
      }
  }
  return { students: out.sort((x, y) => y.total - x.total), domains: [...domains.values()] };
}
