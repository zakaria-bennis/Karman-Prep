import "server-only";
/*
 * What a student answered in one day beyond the quizzes that move a skill's level: time trials, the level
 * check and the older full tests, full-length exams, and the daily challenge. The daily report counts them
 * as the student's own Progress does (src/lib/portal/progress-counted.ts), so the two show one number.
 * Three small reads bounded to the day, never the whole history.
 */
import { readAll } from "@/lib/db/read-all";
import {
  challengeCounted,
  examAnswersCounted,
  quizAnswersCounted,
  type ChallengeRow,
} from "@/lib/portal/progress-counted";
import type { UntypedAdmin } from "@/lib/school/db";
import { activeSeconds } from "@/lib/student/progress";
import { LEVEL_RUN_KINDS } from "@/lib/student/skill-levels-server";
import { creditOf } from "@/lib/subskills/map";
import {
  QUESTION_ORIGIN,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
import { shiftDay, type ReportAnswerRow } from "./daily-report-build";

const MOVES_LEVELS = new Set<string>(LEVEL_RUN_KINDS);
const one = <T>(x: T | T[] | null): T | null => (Array.isArray(x) ? (x[0] ?? null) : x);

export async function dayAnswers(
  db: UntypedAdmin,
  clerkId: string,
  day: string
): Promise<ReportAnswerRow[]> {
  // wide enough for the day in any time zone: buildDailyReport keeps the day itself
  const from = `${shiftDay(day, -1)}T00:00:00Z`;
  const to = `${shiftDay(day, 2)}T00:00:00Z`;
  type Quiz = {
    question_id: string;
    skill_id: string;
    student_answer: string;
    is_correct: boolean;
    answered_at: string;
    response_time_seconds: number;
    quiz_runs: { kind: string } | { kind: string }[] | null;
  } & WithQuestionOrigin;
  type Exam = {
    sitting_id: string;
    answer: string | null;
    is_correct: boolean | null;
    seconds: number | null;
    exam_sittings: { completed_at: string } | { completed_at: string }[] | null;
  };
  const [quiz, exam, challenge] = await Promise.all([
    readAll<Quiz>((a, b) =>
      db
        .from("quiz_run_responses")
        .select(
          `question_id, skill_id, student_answer, is_correct, answered_at, response_time_seconds, quiz_runs!inner(kind), ${QUESTION_ORIGIN}`
        )
        .eq("student_id", clerkId)
        .gte("answered_at", from)
        .lt("answered_at", to)
        .order("id", { ascending: true })
        .range(a, b)
    ),
    readAll<Exam>((a, b) =>
      db
        .from("exam_responses")
        .select("sitting_id, answer, is_correct, seconds, exam_sittings!inner(completed_at)")
        .eq("student_id", clerkId)
        .gte("exam_sittings.completed_at", from)
        .lt("exam_sittings.completed_at", to)
        .order("sitting_id", { ascending: true })
        .order("question_id", { ascending: true })
        .range(a, b)
    ),
    readAll<ChallengeRow>((a, b) =>
      db
        .from("daily_challenge_answers")
        .select("day, is_correct, answered_at, active_ms")
        .eq("student_id", clerkId)
        // by the challenge's own day: an old row may have no moment of its own
        .gte("day", shiftDay(day, -1))
        .lte("day", shiftDay(day, 1))
        .order("day", { ascending: true })
        .order("subject", { ascending: true })
        .range(a, b)
    ),
  ]);
  const row = (a: { at: string | number; correct: boolean; seconds: number }): ReportAnswerRow => ({
    skillId: "",
    subSkillId: "",
    correct: a.correct,
    at: String(a.at),
    seconds: a.seconds,
  });
  const sittings = exam.map((x) => ({
    id: x.sitting_id,
    completed_at: one(x.exam_sittings)?.completed_at ?? "",
  }));
  return [
    ...quiz
      .filter((r) => !MOVES_LEVELS.has(one(r.quiz_runs)?.kind ?? ""))
      .flatMap((r) =>
        quizAnswersCounted([r]).map((a) => ({
          ...row(a),
          seconds: activeSeconds(a.seconds),
          ...creditOf(r.question_id, sourceOfAnswer(r), r.skill_id),
        }))
      ),
    ...examAnswersCounted(exam, sittings).counted.map(row),
    ...challengeCounted(challenge).map(row),
  ];
}
