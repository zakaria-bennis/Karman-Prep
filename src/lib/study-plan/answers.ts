import "server-only";
/*
 * What the study plan reads of a student's answers: every quiz, full-length exam and "Try one like it" of
 * the last weeks, each with its skill, its difficulty, its time against the usual time, the way to the answer (picks,
 * cross-outs) and its place in the sitting. student-profile/ turns them into a picture of the student.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  QUESTION_ORIGIN,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
import { expectedSeconds } from "@/lib/exams/pacing";
import { paceNorms } from "@/lib/exams/store";
import { skills72Of } from "@/lib/play/server/pool72";
import { currentSkillId, skill72 } from "@/lib/skills/ids72";
import { dayKey } from "@/lib/student/streak";
import type { ExamPath } from "@/lib/quiz/signals";
import type { Path, PlanAnswer } from "@/lib/student-profile/evidence";
import { VERY_QUICK } from "@/lib/student-profile/stories";
import { typedMistake } from "@/lib/student-profile/typed";

/** The newest answers are enough: a reading looks at a skill's last seventeen. */
const MOST = 1000;
const CHUNK = 150;

type QuizRow = {
  run_id: string;
  ordinal: number;
  section_key: string;
  student_answer: string;
  quiz_runs: { kind: string } | { kind: string }[];
  question_id: string;
  skill_id: string;
  difficulty: number;
  is_correct: boolean;
  used_hint: boolean;
  response_time_seconds: number;
  answered_at: string;
} & WithQuestionOrigin;
type ExamRow = {
  sitting_id: string;
  module: string;
  position: number;
  answer: string | null;
  path: ExamPath | null;
  question_id: string;
  is_correct: boolean;
  seconds: number;
  exam_sittings: { completed_at: string } | { completed_at: string }[];
};
type Signals = {
  run_id: string;
  question_id: string;
  active_ms: number;
  first_action_ms: number | null;
  picks: ExamPath["picks"];
  crossed: ExamPath["crossed"];
};
type Question = {
  id: string;
  correct_answer: string;
  difficulty_level: number | null;
  answer_format: string | null;
};

type RemixOf = { skill72: string; level?: number };
type RemixRow = {
  is_correct: boolean;
  answered_at: string;
  question_remixes: RemixOf | RemixOf[];
};
/** A remix is about as hard as the question it came from, which is not read here; its level says how far off. */
const MIDDLE = 4;

/** The quizzes with a clock running. */
const TIMED = ["time-trial", "diagnostic"];

/** What was picked, and what was left crossed out at the end. */
export function pathOf(kept: ExamPath): Path {
  const out = new Set<string>();
  for (const c of kept.crossed)
    if (c.on) out.add(c.choice);
    else out.delete(c.choice);
  return { firstMs: kept.firstMs, picks: kept.picks, crossed: [...out] };
}

const chunks = <T>(list: readonly T[]): T[][] =>
  Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) =>
    list.slice(i * CHUNK, (i + 1) * CHUNK)
  );

export interface PlanAnswers {
  /** Newest first. */
  answers: PlanAnswer[];
  /** The skills with a quiz question missed and not put right since. */
  toReview: string[];
}

export async function loadPlanAnswers(
  db: SupabaseClient,
  clerkId: string,
  since: string
): Promise<PlanAnswers> {
  const [quiz, exam, signals, norms, remixes] = await Promise.all([
    db
      .from("quiz_run_responses")
      .select(
        `run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, used_hint, response_time_seconds, answered_at, quiz_runs!inner(kind), ${QUESTION_ORIGIN}`
      )
      .eq("student_id", clerkId)
      .gte("answered_at", since)
      .order("answered_at", { ascending: false })
      .limit(MOST),
    db
      .from("exam_responses")
      .select(
        "sitting_id, module, position, question_id, answer, is_correct, seconds, path, exam_sittings!inner(completed_at)"
      )
      .eq("student_id", clerkId)
      .gte("exam_sittings.completed_at", since)
      .eq("trial", false)
      .not("is_correct", "is", null)
      .limit(MOST),
    db
      .from("quiz_response_signals")
      .select("run_id, question_id, active_ms, first_action_ms, picks, crossed")
      .eq("student_id", clerkId)
      .gte("updated_at", since)
      .order("updated_at", { ascending: false })
      .limit(MOST),
    paceNorms(),
    db
      .from("question_remix_tries")
      .select("is_correct, answered_at, question_remixes!inner(skill72, level)")
      .eq("student_id", clerkId)
      .gte("answered_at", since)
      .not("is_correct", "is", null)
      .limit(MOST),
  ]);
  if (quiz.error) throw quiz.error;
  if (exam.error) throw exam.error;
  const quizRows = (quiz.data ?? []) as unknown as QuizRow[];
  const examRows = (exam.data ?? []) as unknown as ExamRow[];
  // the page's own notes are extra: without them an answer is only right or wrong, and how long it took
  const noted = new Map(
    ((signals.data ?? []) as Signals[]).map((n) => [`${n.run_id}|${n.question_id}`, n])
  );
  const asked = [
    ...quizRows.map((r) => ({
      questionId: r.question_id,
      catalogSkillId: r.skill_id,
      sourceId: sourceOfAnswer(r),
    })),
    ...examRows.map((r) => ({ questionId: r.question_id, catalogSkillId: "" })),
  ];
  const look = [...new Set([...examRows, ...quizRows].map((r) => r.question_id))];
  const [filed, found] = await Promise.all([
    Promise.all(chunks(asked).map((part) => skills72Of(part))),
    Promise.all(
      chunks(look).map(async (part) => {
        const { data, error } = await db
          .from("quiz_questions")
          .select("id, correct_answer, difficulty_level, answer_format")
          .in("id", part);
        if (error) throw error;
        return (data ?? []) as Question[];
      })
    ),
  ]);
  const skillOf = new Map(filed.flatMap((m) => [...m].map(([id, s]) => [id, s.id] as const)));
  const question = new Map(found.flat().map((q) => [q.id, q]));

  const kept: (PlanAnswer & { at: string })[] = [];
  const add = (
    id: string,
    at: string,
    given: string | null,
    a: Pick<PlanAnswer, "difficulty" | "ok" | "seconds" | "path" | "sitting">
  ) => {
    const skillId = skillOf.get(id);
    if (!skillId) return;
    const q = question.get(id);
    const key = q?.correct_answer;
    const expected = expectedSeconds(skillId, a.difficulty, norms);
    const typed = q?.answer_format === "numeric_entry";
    const blank = !given?.trim();
    const first = a.path?.picks[0]?.choice;
    // a typed answer passes through "1" on the way to "12": only a choice picked and left is a change
    const moved = !typed && !blank && first !== undefined && first !== given;
    const mistake =
      typed && !a.ok && !blank && key
        ? typedMistake(given!, [key], a.seconds < expected * VERY_QUICK)
        : undefined;
    kept.push({
      ...a,
      at,
      skillId,
      questionId: id,
      day: dayKey(at),
      expected,
      changed: moved && !a.ok && first === key,
      ...(moved && a.ok ? { mended: true } : {}),
      ...(typed ? { typed } : {}),
      ...(blank ? { blank } : {}),
      ...(mistake ? { mistake } : {}),
      ...(key ? { key } : {}),
    });
  };
  const held = (ids: readonly string[]) => {
    const n = new Map<string, number>();
    for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
    return n;
  };
  const sectionOf = (r: QuizRow) => `${r.run_id}:${r.section_key}`;
  const moduleOf = (r: ExamRow) => `${r.sitting_id}:${r.module}`;
  const quizSize = held(quizRows.map(sectionOf));
  const examSize = held(examRows.map(moduleOf));
  // a run counts its places through all its sections; a section begins at its own first
  const from = new Map<string, number>();
  for (const r of quizRows)
    from.set(sectionOf(r), Math.min(from.get(sectionOf(r)) ?? Infinity, r.ordinal));
  for (const r of quizRows) {
    const note = noted.get(`${r.run_id}|${r.question_id}`);
    const id = sectionOf(r);
    const run = Array.isArray(r.quiz_runs) ? r.quiz_runs[0] : r.quiz_runs;
    add(r.question_id, r.answered_at, r.student_answer, {
      difficulty: r.difficulty,
      // an answer got with a hint is not one they have yet
      ok: r.is_correct && !r.used_hint,
      // time away from the page is not time on the question
      seconds: note?.active_ms ? Math.round(note.active_ms / 1000) : r.response_time_seconds,
      ...(note
        ? {
            path: pathOf({
              firstMs: note.first_action_ms,
              picks: note.picks ?? [],
              crossed: note.crossed ?? [],
            }),
          }
        : {}),
      sitting: {
        id,
        place: r.ordinal - from.get(id)!,
        of: quizSize.get(id)!,
        timed: TIMED.includes(run?.kind),
      },
    });
  }
  for (const r of examRows) {
    const sitting = Array.isArray(r.exam_sittings) ? r.exam_sittings[0] : r.exam_sittings;
    add(r.question_id, sitting.completed_at, r.answer, {
      difficulty: question.get(r.question_id)?.difficulty_level ?? 4,
      ok: r.is_correct,
      seconds: r.seconds,
      ...(r.path ? { path: pathOf(r.path) } : {}),
      sitting: {
        id: moduleOf(r),
        place: r.position,
        of: examSize.get(moduleOf(r))!,
        timed: true,
      },
    });
  }
  // a new question like one they missed, answered alone: the plainest sign of whether it is mended. It
  // keeps no time, so it is taken as an ordinary one. Without the table there are none
  for (const r of (remixes.data ?? []) as unknown as RemixRow[]) {
    const of = Array.isArray(r.question_remixes) ? r.question_remixes[0] : r.question_remixes;
    const skillId = currentSkillId(of?.skill72 ?? "");
    if (!of || !skill72(skillId)) continue;
    const difficulty = MIDDLE + (of.level ?? 0);
    const expected = expectedSeconds(skillId, difficulty, norms);
    kept.push({
      at: r.answered_at,
      day: dayKey(r.answered_at),
      skillId,
      difficulty,
      ok: r.is_correct,
      seconds: expected,
      expected,
    });
  }
  kept.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  // newest first, so the first time a question is met is how it stands now
  const seen = new Set<string>();
  const toReview = new Set<string>();
  for (const r of quizRows) {
    if (seen.has(r.question_id)) continue;
    seen.add(r.question_id);
    const skillId = skillOf.get(r.question_id);
    if (!r.is_correct && skillId) toReview.add(skillId);
  }
  return { answers: kept, toReview: [...toReview] };
}
