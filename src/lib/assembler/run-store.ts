/* Server only. Reads and writes quiz_runs and quiz_run_responses (service role). */
import { assertStartLive } from "@/lib/perf/start-timing";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { readAllCounted } from "@/lib/db/read-all";
import { clampLevel } from "@/components/portal/skill-levels";
import { levelsOf } from "@/lib/levels/server";
import type { LevelState } from "@/lib/levels/rules";
import type { RunForm, RunKind, RunRecord, RunResponse, RunResult } from "./run-types";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { fromSaved, isRead, toSaved, toSavedAgain, withWords, type RunQuestion } from "./run-cards";
import { variantSourcesOf } from "./variant-family";

function db(): SupabaseClient {
  return createAdminClient() as unknown as SupabaseClient;
}

const runRow = z.object({
  id: z.string().uuid(),
  student_id: z.string(),
  kind: z.enum([
    "daily-ten",
    "practice-set",
    "domain-quiz",
    "full-test",
    "diagnostic",
    "time-trial",
  ]),
  run_key: z.string(),
  scope: z.string().nullable(),
  form: z.record(z.string(), z.unknown()),
  snapshots: z.array(z.unknown()).min(1),
  sequence: z.array(z.string()),
  started_at: z.string(),
  completed_at: z.string().nullable(),
  result: z.unknown().nullable(),
  hints_taken: z.record(z.string(), z.number().int()).nullish(),
});

const responseRow = z.object({
  ordinal: z.number().int(),
  section_key: z.string(),
  question_id: z.string().uuid(),
  skill_id: z.string(),
  difficulty: z.number().int(),
  student_answer: z.string(),
  is_correct: z.boolean(),
  used_hint: z.boolean(),
  response_time_seconds: z.number().int(),
  answered_at: z.string(),
  level_before: z.number().int().nullable(),
  level_after: z.number().int().nullable(),
});

const RUN_COLUMNS =
  "id, student_id, kind, run_key, scope, form, snapshots, sequence, started_at, completed_at, result, hints_taken";

function toRecord(value: unknown): RunRecord {
  const row = runRow.parse(value);
  return {
    id: row.id,
    studentId: row.student_id,
    kind: row.kind,
    runKey: row.run_key,
    scope: row.scope,
    form: row.form as unknown as RunForm,
    snapshots: fromSaved(row.snapshots),
    sequence: row.sequence,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    // an open run's `result` holds only a finish's claim (finish-claim.ts): never a result
    result: row.completed_at ? ((row.result as RunResult | null) ?? null) : null,
    hintsTaken: row.hints_taken ?? {},
  };
}

export async function findRunByKey(studentId: string, runKey: string): Promise<RunRecord | null> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select(RUN_COLUMNS)
    .eq("student_id", studentId)
    .eq("run_key", runKey)
    .maybeSingle();
  if (error) throw new Error("Saved run could not be loaded");
  return data ? toRecord(data) : null;
}

/** The student's most recent run of one kind (by start time), or null. */
export async function latestRunOfKind(studentId: string, kind: RunKind): Promise<RunRecord | null> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select(RUN_COLUMNS)
    .eq("student_id", studentId)
    .eq("kind", kind)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Saved run could not be loaded");
  return data ? toRecord(data) : null;
}

/** The student's most recently finished run of one kind and scope, or null. */
export async function latestFinishedRun(
  studentId: string,
  kind: RunKind,
  scope: string
): Promise<RunRecord | null> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select(RUN_COLUMNS)
    .eq("student_id", studentId)
    .eq("kind", kind)
    .eq("scope", scope)
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false })
    .limit(1);
  if (error) throw new Error("Saved run could not be loaded");
  return data?.[0] ? toRecord(data[0]) : null;
}

export async function findOpenRun(
  studentId: string,
  kind: RunKind,
  /** Its scope, or every name that scope has had (play/scopes-before.ts). */
  scope: string | readonly string[],
  /** Only one graded this way. */
  grading?: RunForm["grading"]
): Promise<RunRecord | null> {
  const open = db()
    .from("quiz_runs")
    .select(RUN_COLUMNS)
    .eq("student_id", studentId)
    .eq("kind", kind)
    .in("scope", typeof scope === "string" ? [scope] : [...scope])
    .is("completed_at", null);
  const { data, error } = await (grading ? open.eq("form->>grading", grading) : open)
    .order("started_at", { ascending: false })
    .limit(1);
  if (error) throw new Error("Saved run could not be loaded");
  return data?.[0] ? toRecord(data[0]) : null;
}

/** Sets an open run aside for good (a time trial left past its limit with nothing submitted:
 *  time-trial-run.ts, abandonStaleTrial): its scope gets an "abandoned:" prefix, so no read of the
 *  open or the finished runs of that scope finds it again, and it is never finished, so nothing
 *  counts it. Only while it is still open. */
export async function abandonOpenRun(run: Pick<RunRecord, "id" | "studentId" | "scope">) {
  const { error } = await db()
    .from("quiz_runs")
    .update({ scope: `abandoned:${run.scope ?? ""}` })
    .eq("id", run.id)
    .eq("student_id", run.studentId)
    .is("completed_at", null);
  if (error) throw new Error("Run could not be saved");
}

/** The student's own run. The older full-length test, from before the exams had their own table, is closed:
 *  one never finished reads as gone, so it cannot be opened, answered or scored (founder, 2026-12-30). One
 *  that was finished still opens on its result. */
export async function getOwnedRun(runId: string, studentId: string): Promise<RunRecord | null> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select(RUN_COLUMNS)
    .eq("id", runId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (error) throw new Error("Saved run could not be loaded");
  return openable(data ? toRecord(data) : null);
}

const openable = (run: RunRecord | null) =>
  run?.kind === "full-test" && !run.completedAt ? null : run;

/** All an answer waits for, in one read. */
export type RunToAnswer = {
  run: RunRecord;
  responses: RunResponse[];
  levels: Map<string, LevelState>;
  /** Answers saved in each of the pace guard's windows (STEPS). */
  pace: number[];
  /** When the student last answered each question the run may ask, for a run that picks as it goes. */
  seen?: Map<string, string>;
};

/** `getOwnedRun` with the words of one of its questions, its answers, and what the answer is checked against. */
export async function getRunToAnswer(
  runId: string,
  studentId: string,
  questionId: string
): Promise<RunToAnswer | null> {
  const { data, error } = await db().rpc("run_with_question", {
    p_run: runId,
    p_student: studentId,
    p_question: questionId,
  });
  if (error) throw new Error("Saved run could not be loaded");
  if (!data) return null;
  const { question, answers, levels, pace, seen, ...row } = data as {
    question: QuizQuestionWithChoices | null;
    answers: unknown;
    levels: unknown;
    pace: number[];
    seen: Record<string, string> | null;
  };
  const run = openable(toRecord(row));
  if (!run) return null;
  const snapshots = run.snapshots.map((q) =>
    question && !isRead(q) && q.card.q === questionId ? withWords(q, question) : q
  );
  return {
    run: { ...run, snapshots },
    responses: toResponses(answers),
    levels: levelsOf(levels),
    pace,
    ...(seen ? { seen: new Map(Object.entries(seen)) } : {}),
  };
}

export type NewRun = {
  studentId: string;
  kind: RunKind;
  runKey: string;
  scope: string | null;
  form: RunForm;
  /** With their words: they are at hand for the run's first view, and saved as cards. */
  snapshots: RunQuestion[];
  sequence: string[];
  /** The bank items the run was built from: its variants keep their real question (RunForm.sources). */
  items?: readonly { id: string; family: string }[];
  /** Makes the run ready before it is saved (its first question: runs.ts withNext), so a start is one
   *  write and not two in a row (speed round, 2026-12-27). */
  ready?: (run: RunRecord) => Promise<RunRecord>;
};

/** Inserts a run; if the key already exists (a second tab, a retry), returns the saved one. */
export const insertRun = async (input: NewRun): Promise<RunRecord> =>
  (await insertRunOnce(input)).run;

/** `insertRun`, saying whether the run was made now: one made now has no answers to read, one that was
 *  there already may have. */
export async function insertRunOnce(input: NewRun): Promise<{ run: RunRecord; made: boolean }> {
  const sources = variantSourcesOf(
    input.items ?? [],
    input.snapshots.map((s) => s.binding.questionId)
  );
  const form = sources ? { ...input.form, sources } : input.form;
  // the run's own id is made here: the first question is picked with it
  const id = crypto.randomUUID();
  const draft = {
    id,
    student_id: input.studentId,
    kind: input.kind,
    run_key: input.runKey,
    scope: input.scope,
    form,
    snapshots: input.snapshots,
    sequence: input.sequence,
  };
  const fresh = { started_at: new Date().toISOString(), completed_at: null, result: null };
  const run = input.ready ? await input.ready(toRecord({ ...draft, ...fresh })) : null;
  const made = run
    ? { ...draft, form: run.form, snapshots: run.snapshots, sequence: run.sequence }
    : draft;
  const row = { ...made, snapshots: toSaved(made.snapshots) };
  // a start that already ran out of time saves nothing (the student saw it fail)
  assertStartLive();
  // only the new row's start comes back: the run itself is already here (speed pass, 2026-12-03)
  const { data, error } = await db().from("quiz_runs").insert(row).select("started_at").single();
  if (!error && data) {
    const { started_at } = data as { started_at: string };
    return { run: toRecord({ ...made, ...fresh, started_at }), made: true };
  }
  const existing = await findRunByKey(input.studentId, input.runKey);
  if (existing) return { run: existing, made: false };
  throw new Error("Run could not be started");
}

export async function updateRun(
  runId: string,
  studentId: string,
  patch: {
    form?: RunForm;
    sequence?: string[];
    completed_at?: string;
    result?: RunResult;
    /** Endless adds a question made on demand to an open run (src/lib/play/server/generated.ts). */
    snapshots?: RunQuestion[];
  }
): Promise<void> {
  const { error } = await db()
    .from("quiz_runs")
    .update(patch.snapshots ? { ...patch, snapshots: toSavedAgain(patch.snapshots) } : patch)
    .eq("id", runId)
    .eq("student_id", studentId);
  if (error) throw new Error("Run could not be saved");
}

/** Notes that `count` hints of a question are open; false when the run is not open, or not theirs. */
export async function noteHintTaken(
  run: Pick<RunRecord, "id" | "studentId">,
  questionId: string,
  count: number
): Promise<boolean> {
  const { data, error } = await db().rpc("note_hint_taken", {
    p_student: run.studentId,
    p_run: run.id,
    p_question: questionId,
    p_count: count,
  });
  if (error) throw new Error("Hint could not be saved");
  return data === true;
}

const RESPONSE_COLUMNS =
  "ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, used_hint, response_time_seconds, answered_at, level_before, level_after";

export async function loadResponses(runId: string): Promise<RunResponse[]> {
  const { data, error } = await db()
    .from("quiz_run_responses")
    .select(RESPONSE_COLUMNS)
    .eq("run_id", runId)
    .order("ordinal", { ascending: true });
  if (error) throw new Error("Saved answers could not be loaded");
  return toResponses(data);
}

function toResponses(data: unknown): RunResponse[] {
  return z
    .array(responseRow)
    .parse(data ?? [])
    .map((r) => ({
      ordinal: r.ordinal,
      sectionKey: r.section_key,
      questionId: r.question_id,
      skillId: r.skill_id,
      difficulty: r.difficulty,
      studentAnswer: r.student_answer,
      isCorrect: r.is_correct,
      usedHint: r.used_hint,
      seconds: r.response_time_seconds,
      answeredAt: r.answered_at,
      levelBefore: r.level_before === null ? null : clampLevel(r.level_before),
      levelAfter: r.level_after === null ? null : clampLevel(r.level_after),
    }));
}

/** First answers only: a question already answered in this run keeps its saved answer. */
export async function insertResponses(runId: string, rows: RunResponse[]): Promise<void> {
  await writeResponses(runId, rows, false);
}

/** `insertResponses`, giving back the rows it saved as the database keeps them (an answer already
 *  saved for the question, by another tab, is not among them), so the caller need not read the
 *  run's answers again. */
export async function insertResponsesReturning(
  runId: string,
  rows: RunResponse[]
): Promise<RunResponse[]> {
  return writeResponses(runId, rows, true);
}

async function writeResponses(
  runId: string,
  rows: RunResponse[],
  returning: boolean
): Promise<RunResponse[]> {
  if (!rows.length) return [];
  const write = db()
    .from("quiz_run_responses")
    .upsert(
      rows.map((r) => ({
        run_id: runId,
        ordinal: r.ordinal,
        section_key: r.sectionKey,
        question_id: r.questionId,
        skill_id: r.skillId,
        difficulty: r.difficulty,
        student_answer: r.studentAnswer,
        is_correct: r.isCorrect,
        used_hint: r.usedHint,
        response_time_seconds: r.seconds,
        level_before: r.levelBefore,
        level_after: r.levelAfter,
      })),
      { onConflict: "run_id,question_id", ignoreDuplicates: true }
    );
  const { data, error } = returning ? await write.select(RESPONSE_COLUMNS) : await write;
  // the same answer sent twice in one moment: the other request's has taken its place in the order, and is kept
  if (error?.code === "23505" && returning) return [];
  if (error) throw new Error("Answer could not be saved");
  return returning ? toResponses(data) : [];
}

/** Every question this student answered in any run, with the latest time. */
export async function answeredInRuns(studentId: string): Promise<Map<string, string>> {
  // by the answers' own student, in one read however many quizzes there are (it was the quizzes first,
  // then their answers: speed round, 2026-12-27), and past 1,000 the rest side by side (read-all.ts). A
  // page that cannot be read fails the whole list: a hole would offer questions as never seen.
  const rows = await readAllCounted<{ question_id: string; answered_at: string }>(
    (from, to, count) =>
      db()
        .from("quiz_run_responses")
        .select("question_id, answered_at", count)
        .eq("student_id", studentId)
        .order("answered_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
  ).catch(() => {
    throw new Error("Saved answers could not be loaded");
  });
  // oldest first, so the last one kept is the latest
  return new Map(rows.map((r) => [r.question_id, r.answered_at]));
}

/** Tokens (points) awarded in one run. */
export async function tokensForRun(runId: string, studentId: string): Promise<number> {
  const { data } = await db()
    .from("student_point_awards")
    .select("points")
    .eq("student_id", studentId)
    .like("award_key", `run:${runId}:%`);
  return ((data ?? []) as { points: number }[]).reduce((n, r) => n + r.points, 0);
}

/** Days with a finished Daily 10 (a failed read: none, for what only shows). */
export async function dailyTenDays(studentId: string): Promise<string[]> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select("run_key")
    .eq("student_id", studentId)
    .eq("kind", "daily-ten")
    .not("completed_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(400)
    .then(
      (r) => r,
      (e: unknown) => ({ data: null, error: e })
    );
  if (error) {
    console.error("[runs] Daily 10 days not read", (error as { message?: string })?.message);
    return [];
  }
  return ((data ?? []) as { run_key: string }[]).map((r) => r.run_key.replace("daily-ten:", ""));
}
