import "server-only";
/*
 * The rows the portal is worked out from, each table read once (speed round, 2026-12-27: quiz_runs was
 * read ten times for one page, the exams five). Everything here is found by the student's Clerk id, so it
 * all leaves at once, before the account or the plan is known; load.ts and what it calls (the streak, the
 * coins, the study plan, the guarantee) only pick out their part. Each read throws when it fails: whoever
 * uses it says what a failure means there. The account and the quizzes, which several parts of the page are
 * worked out from, are tried twice. Lists that can pass the database's 1,000 rows are paged.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { fresh } from "@/lib/db/fresh";
import { readAll, readAllCounted } from "@/lib/db/read-all";
import { twice } from "@/lib/db/twice";
import type { ExamResult } from "@/lib/exams/result";
import type { LessonRow } from "@/lib/lessons/progress";
import { LESSON_COLUMNS } from "@/lib/lessons/progress";
import { NOTE_COLUMNS, notesSince, type NoteRow } from "@/lib/student-memory/store";
import { PAST_ZONES } from "@/lib/student/zones";
import { EXAM_ENDED } from "@/lib/student/kept-days";
import { loadPracticeRows } from "@/lib/student/skill-levels-server";
import {
  CHALLENGE_QUESTION,
  EXAM_ANSWER,
  QUIZ_ANSWER,
  type ChallengeAnswerRow,
  type ExamRow,
  type QuizRow,
} from "@/lib/study-plan/answers";
import type { MoveRun } from "@/lib/skills/moves";
import type { Focus, StoredDay } from "@/lib/study-plan/engine";
import type { PlanRunRow } from "@/lib/study-plan/store";
import { OWN_SESSION_COLUMNS, type OwnSessionRow } from "@/lib/tutor-portal/own-sessions";
import type { ChallengeRow } from "./progress-counted";
import { quiet } from "./safe-reads";

/** A quiz, finished or not. Of its large form and result, only the few values the portal needs. */
export type RunRow = PlanRunRow & {
  /** The levels a Daily 10 or domain quiz moved (`moved` is a skill set's one). */
  moves?: MoveRun["moves"];
  id: string;
  kind: string;
  run_key: string;
  started_at: string;
  completed_at: string | null;
  scope: string | null;
  /** How many were asked and right, and the predicted score, where its kind gives one. */
  total: number | null;
  /** A mistake set's: how many were answered. */
  answered?: number | null;
  right: number | null;
  predicted: { reading: number; math: number; total: number } | null;
  /** Coins it still owes, and a Second chance bought and not yet counted (unpaid-coins.ts). */
  unpaid: unknown;
  rescued: string | null;
  rescue_counted: string | null;
};
export type FinishedRun = RunRow & { completed_at: string };
const RUN_COLUMNS = [
  "id, kind, run_key, started_at, completed_at, scope",
  "total:result->total, answered:result->answered, right:result->right, predicted:result->predicted",
  "unpaid:result->play->coins->unpaid",
  "rescued:form->play->>rescued, rescue_counted:result->play->>rescued",
  "mode:form->play->>mode, skill:form->play->>skillId",
  "scope_skill:form->play->scope->>skillId, skills:form->play->scope->skillIds",
  "trial:result->trial, moved:result->play->level, moves:result->play->moves, tested:result->tested72",
].join(", ");

/** A finished full-length exam. */
export type ExamSitting = {
  id: string;
  form: number;
  started_at: string;
  completed_at: string;
  /** When its last module ended (kept-days.ts examTakenAt). */
  ended_at?: string | null;
  coins: number;
  result: ExamResult | null;
};

/** What is kept under the account's own id. */
export type AccountRows = {
  goal_sat_score: number | null;
  time_zone?: string | null;
  /** The time zones they were in before (student/zones.ts). */
  student_settings?: { past: unknown } | { past: unknown }[] | null;
  diagnostic_results: { taken_at: string; score_range_low: number; score_range_high: number }[];
  lesson_progress: LessonRow[];
  study_plans: { started_on: string; focus: Focus | null } | null;
  study_plan_days: StoredDay[];
  student_notes: NoteRow[];
  tutor_own_sessions: OwnSessionRow[];
};
const ACCOUNT = [
  `goal_sat_score, time_zone, student_settings(past:prefs->${PAST_ZONES})`,
  "diagnostic_results(taken_at, score_range_low, score_range_high)",
  `lesson_progress(${LESSON_COLUMNS})`,
  "study_plans(started_on, focus)",
  "study_plan_days(day, tasks)",
  `student_notes(${NOTE_COLUMNS})`,
  `tutor_own_sessions!tutor_own_sessions_student_user_id_fkey(${OWN_SESSION_COLUMNS})`,
].join(", ");

/** The longest an outside tutor's session is still listed after it began. */
const STILL_ON_MS = 2 * 3_600_000;

async function answered<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as T;
}

async function accountRows(db: SupabaseClient, clerkId: string, nowMs: number) {
  const of = (referencedTable: string) => ({ referencedTable });
  const read = async () => {
    const { data, error } = await db
      .from("users")
      .select(ACCOUNT)
      .eq("clerk_id", clerkId)
      .limit(100, of("diagnostic_results"))
      .limit(1000, of("lesson_progress"))
      .order("day", { ascending: false, ...of("study_plan_days") })
      .limit(1000, of("study_plan_days"))
      .gte("student_notes.last_on", notesSince(nowMs))
      .order("last_on", { ascending: false, ...of("student_notes") })
      .limit(200, of("student_notes"))
      .is("tutor_own_sessions.canceled_at", null)
      .gte("tutor_own_sessions.starts_at", new Date(nowMs - STILL_ON_MS).toISOString())
      .order("starts_at", of("tutor_own_sessions"))
      .limit(20, of("tutor_own_sessions"))
      .maybeSingle();
    if (error) throw error;
    return data;
  };
  const data = await twice(read);
  if (!data) throw new Error("No account");
  const row = data as unknown as AccountRows;
  const plan = row.study_plans as unknown;
  // one plan for one account: PostgREST answers it as an object, or as a one-row list
  return { ...row, study_plans: Array.isArray(plan) ? (plan[0] ?? null) : plan } as AccountRows;
}

export function startStudentRows(
  db: SupabaseClient,
  clerkId: string,
  nowMs: number,
  /** The student's own load: exams left until their time ran out are ended first (exams/end-left.ts), and
   *  whether any was is answered. Without it nothing is written, and an unfinished exam is simply not there. */
  endLeft?: (unfinished: { id: string; started_at: string }[]) => Promise<boolean>
) {
  const sittings = () =>
    answered<(Omit<ExamSitting, "completed_at"> & { completed_at: string | null })[]>(
      db
        .from("exam_sittings")
        .select(`id, form, started_at, completed_at, coins, result, ${EXAM_ENDED}`)
        .eq("student_id", clerkId)
        .limit(200)
    );
  const firstRead = sittings();
  const examsEnded = firstRead.then((all) => {
    const open = all.filter((s) => s.completed_at === null);
    return open.length && endLeft ? endLeft(open) : false;
  });
  const examAnswers = () =>
    readAllCounted<ExamRow>(
      (from, to, count) =>
        db
          .from("exam_responses")
          .select(EXAM_ANSWER, count)
          .eq("student_id", clerkId)
          .not("exam_sittings.completed_at", "is", null)
          .order("sitting_id", { ascending: true })
          .order("question_id", { ascending: true })
          .range(from, to) as unknown as PromiseLike<{
          data: ExamRow[] | null;
          error: { message: string } | null;
          count: number | null;
        }>
    );
  const read = quiet(examsEnded.then((again) => (again ? fresh(sittings) : firstRead)));
  const answersRead = quiet(examAnswers());
  const anyEnded = examsEnded.catch(() => false);
  return {
    /** An exam was ended by this load: what was read beside it (a tutor's choice of it) is read again. */
    examsEnded: anyEnded,
    account: quiet(accountRows(db, clerkId, nowMs)),
    runs: quiet(
      twice(() =>
        readAllCounted<RunRow>(
          (from, to, count) =>
            db
              .from("quiz_runs")
              .select(RUN_COLUMNS, count)
              .eq("student_id", clerkId)
              .order("id", { ascending: true })
              .range(from, to) as unknown as PromiseLike<{
              data: RunRow[] | null;
              error: { message: string } | null;
              count: number | null;
            }>
        )
      )
    ),
    // every answer of every quiz, oldest first
    runAnswers: quiet(
      readAllCounted<QuizRow>(
        (from, to, count) =>
          db
            .from("quiz_run_responses")
            .select(QUIZ_ANSWER, count)
            .eq("student_id", clerkId)
            .order("answered_at", { ascending: true })
            .order("id", { ascending: true })
            .range(from, to) as unknown as PromiseLike<{
            data: QuizRow[] | null;
            error: { message: string } | null;
            count: number | null;
          }>
      )
    ),
    /** Every exam started, one still open too. */
    sittings: read,
    exams: quiet(read.then((all) => all.filter((s): s is ExamSitting => s.completed_at !== null))),
    // every question of those exams, answered or left blank
    examAnswers: quiet(anyEnded.then((again) => (again ? fresh(examAnswers) : answersRead))),
    challenges: quiet(
      readAllCounted<ChallengeRow & ChallengeAnswerRow & { subject: string }>(
        (from, to, count) =>
          db
            .from("daily_challenge_answers")
            .select(
              `day, subject, is_correct, answered_at, active_ms, ${CHALLENGE_QUESTION}`,
              count
            )
            .eq("student_id", clerkId)
            .order("day", { ascending: true })
            .order("subject", { ascending: true })
            .range(from, to) as unknown as PromiseLike<{
            data: (ChallengeRow & ChallengeAnswerRow & { subject: string })[] | null;
            error: { message: string } | null;
            count: number | null;
          }>
      )
    ),
    // the practice from before the quizzes: its sessions with their answers
    practice: quiet(loadPracticeRows(clerkId)),
    trials: quiet(
      readAll<{ started_at: string }>((from, to) =>
        db
          .from("time_trial_runs")
          .select("started_at")
          .eq("student_id", clerkId)
          .order("id", { ascending: true })
          .range(from, to)
      )
    ),
    saves: quiet(
      answered<{ day: string }[]>(
        db.from("student_streak_saves").select("day").eq("student_id", clerkId).limit(1000)
      )
    ),
  };
}

export type StudentRows = ReturnType<typeof startStudentRows>;

export const finishedRuns = (runs: readonly RunRow[]): FinishedRun[] =>
  runs.filter((r): r is FinishedRun => r.completed_at !== null);
