import "server-only";
/*
 * The days that count for a student's streak: a finished task, or a day kept with a Streak saver. The rule
 * is in streak.ts. One read for everything that shows, pays or saves the streak, so no two places can
 * disagree about it.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll } from "@/lib/db/read-all";
import { CHALLENGE_SUBJECTS } from "@/lib/plans/access";
import { createAdminClient } from "@/lib/supabase/server";
import { zoneAtOf } from "./own-day";
import { answeredIn, dayKey, keepsStreak, type Finished } from "./streak";

type Run = {
  kind: string;
  run_key: string;
  scope: string | null;
  completed_at: string;
  /** How many questions were asked, and a time trial's round: how many were answered counts for a review and a
   *  time trial (streak.ts). */
  total?: number | null;
  answered?: number | null;
  trial?: { answered?: number; counted?: boolean } | null;
};
type PlanDay = {
  day: string;
  tasks: { type?: string; done?: boolean; doneOn?: string; doneAt?: string }[] | null;
};
type Answered = { day: string; answered_at?: string | null };

export type Kept = {
  runs: readonly Run[];
  /** One a question answered, by the challenge's own day (Central), and when. */
  challenges: readonly Answered[];
  /** When an exam (`examTakenAt`), a lesson or an older practice set was finished. */
  times: readonly (string | null)[];
  plan: readonly PlanDay[];
  saved: readonly { day: string }[];
  /** The time zone the student was in at a moment (zones.ts): a task counts for the day it was there. Central
   *  without it. */
  zone?: (at: string) => string;
};

function sortOf({ kind, scope }: Run): Finished {
  if (kind === "daily-ten") return "daily";
  if (kind === "time-trial") return "trial";
  if (kind !== "practice-set") return kind === "domain-quiz" ? "set" : "exam";
  if (scope?.startsWith("endless:")) return "endless";
  return /^review(-set)?:/.test(scope ?? "") ? "review" : "set";
}

/** A finished exam's row: `ended_at` is when its last module ended (the plan's fourth). */
export type ExamEnd = { completed_at: string; ended_at?: string | null };
export const EXAM_ENDED = "ended_at:plan->modules->3->>endedAt";
/** When an exam was taken. One whose time ran out with its page closed is scored when it is next opened,
 *  which can be days later: it counts for the day it ended (since 2026-12-28 `completed_at` says so too). */
export const examTakenAt = (x: ExamEnd) => x.ended_at ?? x.completed_at;

/** The student's own day a challenge question was answered on. One handed in after its challenge had ended still
 *  counts for that challenge's day. */
const challengeOn = ({ day, answered_at }: Answered, zone: Kept["zone"]) =>
  answered_at && dayKey(answered_at) === day ? dayKey(answered_at, zone?.(answered_at)) : day;

/** The days, oldest first. Pure. */
export function keptDaysOf({ runs, challenges, times, plan, saved, zone }: Kept): string[] {
  const days = new Set<string>();
  for (const r of runs)
    // a time trial with fewer than half its questions answered is no finished task (time-trial.ts)
    if (keepsStreak(sortOf(r), answeredIn(r)) && r.trial?.counted !== false)
      // a Daily 10 belongs to its own day, though it was finished past midnight
      days.add(
        /^daily-ten:(\d{4}-\d{2}-\d{2})$/.exec(r.run_key)?.[1] ??
          dayKey(r.completed_at, zone?.(r.completed_at))
      );
  // both questions finish it, on the day of the later one
  const answered = new Map<string, string[]>();
  for (const c of challenges)
    answered.set(c.day, [...(answered.get(c.day) ?? []), challengeOn(c, zone)]);
  for (const on of answered.values())
    if (on.length >= CHALLENGE_SUBJECTS.length) days.add(on.reduce((a, b) => (a > b ? a : b)));
  for (const at of times) if (at) days.add(dayKey(at, zone?.(at)));
  // the plan keeps only a lesson's and a pack's own "done"; its quizzes are runs, read above
  for (const { day, tasks } of plan)
    for (const t of tasks ?? [])
      if (t.done && (t.type === "lesson" || t.type === "cards"))
        days.add(t.doneAt ? dayKey(t.doneAt, zone?.(t.doneAt)) : (t.doneOn ?? day));
  for (const { day } of saved) days.add(day);
  return [...days].sort();
}

/** A table that is not there yet (Postgres and PostgREST's codes) holds nothing; any other failure counts. */
const NO_TABLE = new Set(["42P01", "PGRST205", "PGRST200"]);
type Answer<T> = PromiseLike<{
  data: T[] | null;
  error: { code?: string; message: string } | null;
}>;
type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;
async function some<T>(read: Answer<unknown>): Promise<T[]> {
  const { data, error } = await read;
  if (error && !NO_TABLE.has(String(error.code))) throw new Error(error.message);
  return (data ?? []) as T[];
}

/** The days that count, or null when they could not be read: the Daily 10 pays for the streak once, so a
 *  failed read must pay nothing rather than a one-day streak for good. */
export async function keptDaysRead(clerkId: string): Promise<string[] | null> {
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    // a run's result is large, so it is opened only for the few whose length matters
    const finished = (columns: string) =>
      db
        .from("quiz_runs")
        .select(columns)
        .eq("student_id", clerkId)
        .not("completed_at", "is", null)
        .order("id", { ascending: true });
    const [zone, runs, sized, challenges, exams, sessions, lessons, plan, saved] =
      await Promise.all([
        zoneAtOf(clerkId),
        readAll<Run>(
          (from, to) =>
            finished("kind, run_key, scope, completed_at").range(from, to) as unknown as Page<Run>
        ),
        readAll<Run>(
          (from, to) =>
            finished(
              "kind, run_key, scope, completed_at, total:result->total, answered:result->answered, trial:result->trial"
            )
              .or("kind.eq.time-trial,scope.like.review%")
              .range(from, to) as unknown as Page<Run>
        ),
        readAll<Answered>((from, to) =>
          db
            .from("daily_challenge_answers")
            .select("day, answered_at")
            .eq("student_id", clerkId)
            .order("day", { ascending: true })
            .order("subject", { ascending: true })
            .range(from, to)
        ),
        some<ExamEnd>(
          db
            .from("exam_sittings")
            .select(`completed_at, ${EXAM_ENDED}`)
            .eq("student_id", clerkId)
            .not("completed_at", "is", null)
            .limit(1000)
        ),
        readAll<{ completed_at: string }>((from, to) =>
          db
            .from("catalog_practice_sessions")
            .select("completed_at")
            .eq("student_id", clerkId)
            .not("completed_at", "is", null)
            .order("id", { ascending: true })
            .range(from, to)
        ),
        // a lesson and a plan are kept under the account's own id
        some<{ done_at: string }>(
          db
            .from("lesson_progress")
            .select("done_at, users!inner(clerk_id)")
            .eq("users.clerk_id", clerkId)
            .not("done_at", "is", null)
            .limit(1000)
        ),
        some<PlanDay>(
          db
            .from("study_plan_days")
            .select("day, tasks, users!inner(clerk_id)")
            .eq("users.clerk_id", clerkId)
            .order("day", { ascending: false })
            .limit(1000)
        ),
        some<{ day: string }>(
          db.from("student_streak_saves").select("day").eq("student_id", clerkId).limit(1000)
        ),
      ]);
    return keptDaysOf({
      // a review or a trial is in both lists; without its size it counts for nothing
      runs: [...runs, ...sized],
      challenges,
      times: [
        ...exams.map(examTakenAt),
        ...sessions.map((s) => s.completed_at),
        ...lessons.map((l) => l.done_at),
      ],
      plan,
      saved,
      zone,
    });
  } catch (error) {
    console.error("[streak] kept days not read", error instanceof Error ? error.message : error);
    return null;
  }
}
