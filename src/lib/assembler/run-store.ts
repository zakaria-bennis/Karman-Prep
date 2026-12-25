/* Server only. Reads and writes quiz_runs and quiz_run_responses (service role). */
import { assertStartLive } from "@/lib/perf/start-timing";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import { clampLevel } from "@/components/portal/skill-levels";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import type { RunForm, RunKind, RunRecord, RunResponse, RunResult } from "./run-types";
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
    snapshots: row.snapshots as CatalogDeliverySnapshot[],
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
  scope: string
): Promise<RunRecord | null> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select(RUN_COLUMNS)
    .eq("student_id", studentId)
    .eq("kind", kind)
    .eq("scope", scope)
    .is("completed_at", null)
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

export async function getOwnedRun(runId: string, studentId: string): Promise<RunRecord | null> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select(RUN_COLUMNS)
    .eq("id", runId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (error) throw new Error("Saved run could not be loaded");
  return data ? toRecord(data) : null;
}

/** Inserts a run; if the key already exists (a second tab, a retry), returns the saved one. */
export async function insertRun(input: {
  studentId: string;
  kind: RunKind;
  runKey: string;
  scope: string | null;
  form: RunForm;
  snapshots: CatalogDeliverySnapshot[];
  sequence: string[];
  /** The bank items the run was built from: its variants keep their real question (RunForm.sources). */
  items?: readonly { id: string; family: string }[];
}): Promise<RunRecord> {
  // a start that already ran out of time saves nothing (the student saw it fail)
  assertStartLive();
  const sources = variantSourcesOf(
    input.items ?? [],
    input.snapshots.map((s) => s.binding.questionId)
  );
  const form = sources ? { ...input.form, sources } : input.form;
  const row = {
    student_id: input.studentId,
    kind: input.kind,
    run_key: input.runKey,
    scope: input.scope,
    form,
    snapshots: input.snapshots,
    sequence: input.sequence,
  };
  // only the new row's id and start come back: the run itself is already here, and an endless
  // run's snapshots are a megabyte or more (speed pass, 2026-12-03)
  const { data, error } = await db()
    .from("quiz_runs")
    .insert(row)
    .select("id, started_at")
    .single();
  if (!error && data) {
    const saved = data as { id: string; started_at: string };
    return toRecord({
      ...row,
      id: saved.id,
      started_at: saved.started_at,
      completed_at: null,
      result: null,
    });
  }
  const existing = await findRunByKey(input.studentId, input.runKey);
  if (existing) return existing;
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
    snapshots?: CatalogDeliverySnapshot[];
  }
): Promise<void> {
  const { error } = await db()
    .from("quiz_runs")
    .update(patch)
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
  if (error) throw new Error("Answer could not be saved");
  return returning ? toResponses(data) : [];
}

/** Every question this student answered in any run, with the latest time. */
export async function answeredInRuns(studentId: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const client = db();
  // every run and every answer, a page at a time: one read stops at 1,000 rows (read-all.ts), which
  // cut off a hundred runs' answers past the thousandth (data audit, 2026-12-04)
  const runs = await readAll<{ id: string }>((from, to) =>
    client
      .from("quiz_runs")
      .select("id")
      .eq("student_id", studentId)
      .order("id", { ascending: true })
      .range(from, to)
  ).catch(() => {
    throw new Error("Saved runs could not be loaded");
  });
  const ids = runs.map((r) => r.id);
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
  // every chunk at once (they were read one after another; speed pass, 2026-12-03). A chunk that
  // cannot be read fails the whole list: a hole would offer questions as never seen (review).
  const read = await Promise.all(
    parts.map((part) =>
      readAll<{ question_id: string; answered_at: string }>((from, to) =>
        client
          .from("quiz_run_responses")
          .select("question_id, answered_at")
          .in("run_id", part)
          .order("id", { ascending: true })
          .range(from, to)
      )
    )
  ).catch(() => {
    throw new Error("Saved answers could not be loaded");
  });
  for (const data of read) {
    for (const row of data) {
      const prev = out.get(row.question_id);
      if (!prev || prev < row.answered_at) out.set(row.question_id, row.answered_at);
    }
  }
  return out;
}

/** Families of questions in the student's earlier full-length tests (both Module 2 variants). */
/** Whether the student has a full-length test started and not yet finished. */
export async function openFullTest(studentId: string): Promise<boolean> {
  const { count, error } = await db()
    .from("quiz_runs")
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentId)
    .eq("kind", "full-test")
    .is("completed_at", null);
  if (error) throw new Error("Saved tests could not be loaded");
  return (count ?? 0) > 0;
}

export async function fullTestQuestionIds(studentId: string): Promise<string[]> {
  const { data, error } = await db()
    .from("quiz_runs")
    .select("form")
    .eq("student_id", studentId)
    .eq("kind", "full-test");
  if (error) throw new Error("Saved tests could not be loaded");
  return ((data ?? []) as { form: RunForm }[]).flatMap((row) =>
    row.form.sections.flatMap((s) => [
      ...s.questionIds,
      ...(s.variants ? [...s.variants.easier, ...s.variants.harder] : []),
    ])
  );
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
  return (await dailyTenDaysRead(studentId)) ?? [];
}

/** Days with a finished Daily 10, or null when they could not be read: the streak they make is paid
 *  once, so a failed read must pay nothing rather than a 1-day streak for good. */
export async function dailyTenDaysRead(studentId: string): Promise<string[] | null> {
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
    return null;
  }
  return ((data ?? []) as { run_key: string }[]).map((r) => r.run_key.replace("daily-ten:", ""));
}
