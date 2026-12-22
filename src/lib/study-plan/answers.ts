import "server-only";
/*
 * What the study plan reads of a student's answers: every quiz and full-length exam of the last weeks,
 * each with its skill, its difficulty, its time against the usual time, and whether a right answer was
 * changed. read.ts turns them into the plan's readings.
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
import { dayKey } from "@/lib/student/streak";
import type { PlanAnswer } from "./read";

/** The newest answers are enough: a reading looks at a skill's last seventeen. */
const MOST = 1000;
const CHUNK = 150;

type QuizRow = {
  run_id: string;
  question_id: string;
  skill_id: string;
  difficulty: number;
  is_correct: boolean;
  used_hint: boolean;
  response_time_seconds: number;
  answered_at: string;
} & WithQuestionOrigin;
type ExamRow = {
  question_id: string;
  is_correct: boolean;
  seconds: number;
  exam_sittings: { completed_at: string } | { completed_at: string }[];
};
type Changed = { run_id: string; question_id: string; first_pick: string };
type Question = { id: string; correct_answer: string; difficulty_level: number | null };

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
  const [quiz, exam, changed, norms] = await Promise.all([
    db
      .from("quiz_run_responses")
      .select(
        `run_id, question_id, skill_id, difficulty, is_correct, used_hint, response_time_seconds, answered_at, quiz_runs!inner(student_id), ${QUESTION_ORIGIN}`
      )
      .eq("quiz_runs.student_id", clerkId)
      .gte("answered_at", since)
      .order("answered_at", { ascending: false })
      .limit(MOST),
    db
      .from("exam_responses")
      .select("question_id, is_correct, seconds, exam_sittings!inner(student_id, completed_at)")
      .eq("exam_sittings.student_id", clerkId)
      .gte("exam_sittings.completed_at", since)
      .eq("trial", false)
      .not("answer", "is", null)
      .not("is_correct", "is", null)
      .limit(MOST),
    db
      .from("quiz_response_signals")
      .select("run_id, question_id, first_pick")
      .eq("student_id", clerkId)
      .gt("changes", 0)
      .not("first_pick", "is", null)
      .gte("updated_at", since)
      .limit(MOST),
    paceNorms(),
  ]);
  if (quiz.error) throw quiz.error;
  if (exam.error) throw exam.error;
  const quizRows = (quiz.data ?? []) as unknown as QuizRow[];
  const examRows = (exam.data ?? []) as unknown as ExamRow[];
  // the page's own notes are extra: without them a changed answer is only a missed one
  const first = new Map(
    ((changed.data ?? []) as Changed[]).map((c) => [`${c.run_id}|${c.question_id}`, c.first_pick])
  );
  const firstOf = (r: QuizRow) =>
    r.is_correct ? undefined : first.get(`${r.run_id}|${r.question_id}`);
  const asked = [
    ...quizRows.map((r) => ({
      questionId: r.question_id,
      catalogSkillId: r.skill_id,
      sourceId: sourceOfAnswer(r),
    })),
    ...examRows.map((r) => ({ questionId: r.question_id, catalogSkillId: "" })),
  ];
  const look = [
    ...new Set([
      ...examRows.map((r) => r.question_id),
      ...quizRows.filter((r) => firstOf(r)).map((r) => r.question_id),
    ]),
  ];
  const [filed, found] = await Promise.all([
    Promise.all(chunks(asked).map((part) => skills72Of(part))),
    Promise.all(
      chunks(look).map(async (part) => {
        const { data, error } = await db
          .from("quiz_questions")
          .select("id, correct_answer, difficulty_level")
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
    a: Pick<PlanAnswer, "difficulty" | "ok" | "seconds" | "changed">
  ) => {
    const skillId = skillOf.get(id);
    if (skillId)
      kept.push({
        ...a,
        at,
        skillId,
        day: dayKey(at),
        expected: expectedSeconds(skillId, a.difficulty, norms),
      });
  };
  for (const r of quizRows) {
    const pick = firstOf(r);
    add(r.question_id, r.answered_at, {
      difficulty: r.difficulty,
      // an answer got with a hint is not one they have yet
      ok: r.is_correct && !r.used_hint,
      seconds: r.response_time_seconds,
      changed: pick !== undefined && pick === question.get(r.question_id)?.correct_answer,
    });
  }
  for (const r of examRows) {
    const sitting = Array.isArray(r.exam_sittings) ? r.exam_sittings[0] : r.exam_sittings;
    add(r.question_id, sitting.completed_at, {
      difficulty: question.get(r.question_id)?.difficulty_level ?? 4,
      ok: r.is_correct,
      seconds: r.seconds,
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
