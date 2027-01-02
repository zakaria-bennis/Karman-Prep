/* Server only. Nobody reads and answers a question in three seconds, twenty times in a row; a
   script does (founder, 2026-11-17: speed limits against scrapers and click-macros). When an
   account answers, or opens new sets, faster than a person could, the next request is refused
   until the minute has passed. A student working normally never meets it: the limits sit far
   above the quickest honest pace, and whole timed sections, sent in one piece, are not counted
   question by question. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";

export const PACE = {
  windowMs: 60_000,
  /** Answers saved one at a time, in a minute. */
  answers: 20,
  /** New quizzes opened in a minute. */
  starts: 8,
} as const;

/** Someone who keeps it up is frozen for longer (founder, 2026-11-17: "a longer freeze for
 *  repeating speeders"). Each step is a pace no person holds: an answer every 7 seconds for a
 *  quarter of an hour, or every 12 seconds for a whole hour. Past a step, answers are refused
 *  until that much time has gone by with fewer, so the freeze lasts up to the step's length. */
export const FREEZES = [
  { windowMs: 15 * 60_000, answers: 130 },
  { windowMs: 60 * 60_000, answers: 300 },
] as const;

/** What an answer's pace is held to. The database counts the same three windows (run_with_question). */
export const STEPS = [{ windowMs: PACE.windowMs, answers: PACE.answers }, ...FREEZES] as const;

/** Runs graded a whole section at a time (grading "end"): their answers arrive in one piece. */
export const SECTION_GRADED = ["time-trial", "diagnostic"] as const;

/** Time trials finished in an hour. The shortest round takes a person about a quarter of an hour. */
export const TRIAL_PACE = { windowMs: 60 * 60_000, finished: 12 } as const;

export class PaceError extends Error {
  constructor() {
    super("Too fast to be reading");
    this.name = "PaceError";
  }
}

/** Whether another one now would be more than a person could do. */
export const overPace = (countInWindow: number, limit: number) => countInWindow >= limit;

function db(): SupabaseClient {
  return createAdminClient() as unknown as SupabaseClient;
}

/** Refuses when this student has already saved as many answers in the last minute as the limit,
 *  or has kept a scraper's pace for long enough to be frozen. */
export async function assertAnswerPace(studentId: string, now = Date.now()): Promise<void> {
  const counts = await Promise.all(
    STEPS.map((step) =>
      db()
        .from("quiz_run_responses")
        .select("id, quiz_runs!inner(kind, form)", { count: "exact", head: true })
        .eq("student_id", studentId)
        // a timed section's answers are saved together when it ends: a 27-question time trial
        // finished a moment ago is not 27 answers in a minute (reliability sweep, 2026-12-09)
        .not("quiz_runs.kind", "in", `(${SECTION_GRADED.join(",")})`)
        // nor are the 20 answers of a mistakes homework, handed in the same way
        .or("form->>grading.is.null,form->>grading.neq.end", { referencedTable: "quiz_runs" })
        .gte("answered_at", new Date(now - step.windowMs).toISOString())
    )
  );
  // a count that cannot be read never stops a student from answering
  refuseOverPace(
    studentId,
    counts.map(({ count, error }) => (error ? null : count))
  );
}

/** The same, for counts that are read: one for each of STEPS (run_with_question reads them with the run). */
export function refuseOverPace(studentId: string, counts: readonly (number | null)[]): void {
  STEPS.forEach((step, i) => {
    const count = counts[i] ?? null;
    if (count !== null && overPace(count, step.answers)) {
      console.warn("[pace] answers refused", { studentId, count, minutes: step.windowMs / 60_000 });
      throw new PaceError();
    }
  });
}

/** Refuses when this student has already opened as many quizzes in the last minute as the limit. */
export async function assertStartPace(studentId: string, now = Date.now()): Promise<void> {
  const since = new Date(now - PACE.windowMs).toISOString();
  const { count, error } = await db()
    .from("quiz_runs")
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentId)
    .gte("started_at", since);
  if (error || count === null) return;
  if (overPace(count, PACE.starts)) {
    console.warn("[pace] starts refused", { studentId, count });
    throw new PaceError();
  }
}

/** Refuses to grade another time trial once this student has finished more in the last hour than a
 *  person could sit. Asked when a round is handed in; the answers of a refused round stay as they were
 *  kept. */
export async function assertTrialPace(studentId: string, now = Date.now()): Promise<void> {
  const { count, error } = await db()
    .from("quiz_runs")
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentId)
    .eq("kind", "time-trial")
    .gte("completed_at", new Date(now - TRIAL_PACE.windowMs).toISOString());
  if (error || count === null) return;
  if (overPace(count, TRIAL_PACE.finished)) {
    console.warn("[pace] time trial refused", { studentId, count });
    throw new PaceError();
  }
}

/** The same limits for the earlier practice screens, which keep their answers in tables of their own. */
export async function assertOlderAnswerPace(
  table: "catalog_practice_responses" | "question_responses",
  studentId: string,
  now = Date.now()
): Promise<void> {
  const steps = [{ windowMs: PACE.windowMs, answers: PACE.answers }, ...FREEZES];
  // the newest answers, as many as the longest step allows, in one read
  const { data, error } = await db()
    .from(table)
    .select("answered_at")
    .eq("student_id", studentId)
    .gte("answered_at", new Date(now - Math.max(...steps.map((s) => s.windowMs))).toISOString())
    .order("answered_at", { ascending: false })
    .limit(Math.max(...steps.map((s) => s.answers)));
  if (error || !data) return;
  const times = (data as { answered_at: string }[]).map((r) => Date.parse(r.answered_at));
  for (const step of steps) {
    const count = times.filter((at) => at >= now - step.windowMs).length;
    if (!overPace(count, step.answers)) continue;
    console.warn("[pace] answers refused", { studentId, table, count });
    throw new PaceError();
  }
}
