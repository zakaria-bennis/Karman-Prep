import "server-only";
/*
 * The remixes students asked for (src/lib/remix): each new question beside the one it came from, what the
 * two readers said before it was handed out, and how students did. Reading only; pulling one or putting
 * it back is in src/app/admin/bank/remixes/actions.ts, and nothing here writes to the bank.
 */
import { loadExamQuestions } from "@/lib/exams/questions";
import type { BlindSolve, SideBySide } from "@/lib/remix/draft";
import type { Remix } from "@/lib/remix/check";
import { remixReview } from "@/lib/remix/review";
import { remixOn } from "@/lib/remix/settings";
import { skill72 } from "@/lib/skills/ids72";
import type { StudentQuizQuestion, StudentQuizReview } from "@/types/quiz";
import { adb, DAY, fullName } from "./db";

export type RemixStatus = "making" | "ready" | "failed" | "pulled";
export interface AdminRemix {
  id: string;
  status: RemixStatus;
  skill: string;
  math: boolean;
  /** The first words of the question. */
  stem: string;
  at: string;
  askedBy: string;
  tries: number;
  answered: number;
  right: number;
  /** What students said is wrong with it. */
  problems: Array<{ who: string; said: string }>;
}
/** One side of the pair, as the student is shown it once answered. */
export interface Shown {
  question: StudentQuizQuestion;
  review: StudentQuizReview;
}
export interface RemixPair {
  id: string;
  sourceId: string;
  remix: Shown | null;
  source: Shown | null;
  record: { tries: number; solved: BlindSolve; judged: SideBySide } | null;
  key: string | null;
}
export interface RemixList {
  list: AdminRemix[];
  /** Of the last thirty days. */
  counts: { ready: number; pulled: number; failed: number; answered: number; right: number };
  on: boolean;
}

type Row = {
  id: string;
  source_question_id: string;
  skill72: string;
  asked_by: string;
  status: RemixStatus;
  question: StudentQuizQuestion | null;
  created_at: string;
};
type TryRow = {
  remix_id: string;
  student_id: string;
  is_correct: boolean | null;
  answer: string | null;
  problem: string | null;
};

const LATEST = 60;
/** A skill the map no longer has, from its code: "rw-boundaries" reads "Boundaries". */
const named = (code: string) => {
  const w = code.replace(/^(m|rw)-/, "").replace(/-/g, " ");
  return w.charAt(0).toUpperCase() + w.slice(1);
};
const plain = (t: string) =>
  t
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** The latest ones, newest first; null when they could not be read. */
export async function loadRemixes(now = Date.now()): Promise<RemixList | null> {
  const db = adb();
  const { data, error } = await db
    .from("question_remixes")
    .select("id, source_question_id, skill72, asked_by, status, question, created_at")
    .order("seq", { ascending: false })
    .limit(LATEST);
  if (error) return null;
  const rows = (data ?? []) as Row[];
  const since = new Date(now - 30 * DAY).toISOString();
  const month = (status: RemixStatus) =>
    db
      .from("question_remixes")
      .select("id", { count: "exact", head: true })
      .eq("status", status)
      .gte("created_at", since);
  const answers = () =>
    db
      .from("question_remix_tries")
      .select("remix_id", { count: "exact", head: true })
      .not("answer", "is", null)
      .gte("given_at", since);
  const [tries, ready, pulled, failed, answered, right] = await Promise.all([
    rows.length
      ? db
          .from("question_remix_tries")
          .select("remix_id, student_id, is_correct, answer, problem")
          .in(
            "remix_id",
            rows.map((r) => r.id)
          )
          .limit(5000)
      : { data: [], error: null },
    month("ready"),
    month("pulled"),
    month("failed"),
    answers(),
    answers().eq("is_correct", true),
  ]);
  if (tries.error || ready.error || pulled.error || failed.error || answered.error || right.error)
    return null;
  const given = (tries.data ?? []) as TryRow[];
  const who = new Map<string, string>();
  const ids = [
    ...new Set([
      ...rows.map((r) => r.asked_by),
      ...given.filter((t) => t.problem).map((t) => t.student_id),
    ]),
  ];
  for (let i = 0; i < ids.length; i += 200) {
    const { data: users } = await db
      .from("users")
      .select("clerk_id, first_name, last_name, email")
      .in("clerk_id", ids.slice(i, i + 200));
    for (const u of (users ?? []) as Array<{ clerk_id: string } & Parameters<typeof fullName>[0]>)
      who.set(u.clerk_id, fullName(u));
  }
  return {
    on: remixOn(process.env),
    counts: {
      ready: ready.count ?? 0,
      pulled: pulled.count ?? 0,
      failed: failed.count ?? 0,
      answered: answered.count ?? 0,
      right: right.count ?? 0,
    },
    list: rows.map((r) => {
      const mine = given.filter((t) => t.remix_id === r.id);
      const skill = skill72(r.skill72);
      return {
        id: r.id,
        status: r.status,
        skill: skill?.name ?? named(r.skill72),
        math: skill ? skill.section === "Math" : r.skill72.startsWith("m-"),
        stem: plain(r.question?.question_text ?? "").slice(0, 160),
        at: r.created_at,
        askedBy: who.get(r.asked_by) ?? "A student",
        tries: mine.length,
        answered: mine.filter((t) => t.answer !== null).length,
        right: mine.filter((t) => t.is_correct).length,
        problems: mine.flatMap((t) =>
          t.problem ? [{ who: who.get(t.student_id) ?? "A student", said: t.problem }] : []
        ),
      };
    }),
  };
}

/** One remix and the question it came from, both as a student sees them once answered. */
export async function loadRemixPair(id: string): Promise<RemixPair | null> {
  const { data, error } = await adb()
    .from("question_remixes")
    .select("id, source_question_id, question, answer, explanation, record")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as {
    id: string;
    source_question_id: string;
    question: StudentQuizQuestion | null;
    answer: { answer: string; alsoRight: string[] } | null;
    explanation: Remix["explanation"] | null;
    record: RemixPair["record"];
  };
  const found = await loadExamQuestions([row.source_question_id], { gate: false }).catch(
    () => null
  );
  const s = found?.get(row.source_question_id)?.snapshot;
  return {
    id: row.id,
    sourceId: row.source_question_id,
    key: row.answer?.answer ?? null,
    record: row.record,
    remix:
      row.question && row.answer && row.explanation
        ? {
            question: { ...row.question, id: row.id },
            review: remixReview(
              { question: row.question, answer: row.answer.answer, explanation: row.explanation },
              row.answer.answer,
              true
            ),
          }
        : null,
    source: s
      ? {
          question: s.student,
          review: {
            ...s.review,
            correct_answer: s.answer.correctAnswer,
            numeric_tolerance: s.answer.numericTolerance,
            isCorrect: true,
            studentAnswer: s.answer.correctAnswer,
          },
        }
      : null,
  };
}
