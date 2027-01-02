/*
 * Server only. The answers of a timed section still being worked (quiz_run_picks, migration
 * 20261222208200): kept as they are given, never graded and never counted, apart from
 * quiz_run_responses, which holds graded answers only and is read as such everywhere. A reopened run
 * brings them back, and the submit grades the later of what it was sent and what is kept here.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import type { TimedAnswer } from "@/lib/quiz/answer-times";
import { TRIAL_GRACE_MS } from "@/lib/student/time-trial";
import { getOwnedRun } from "./run-store";
import type { RunRecord, RunResponse, RunView } from "./run-types";
import { buildView } from "./run-view";

const db = () => createAdminClient() as unknown as SupabaseClient;

export const picksSchema = z
  .object({
    runId: z.string().uuid(),
    answers: z
      .array(
        z
          .object({
            questionId: z.string().uuid(),
            answer: z.string().max(200).nullable(),
            at: z.string().datetime({ offset: true }),
          })
          .strict()
      )
      .min(1)
      .max(60),
  })
  .strict();

/** Keeps answers of a section under way. False when there is none to keep them for: not this
 *  student's run, submitted, set aside, or its time is up. "early": a time trial whose Start was not heard yet
 *  (begin-trial.ts tells it again), so they can be kept in a moment. */
export async function savePicks(
  studentId: string,
  input: z.infer<typeof picksSchema>
): Promise<boolean | "early"> {
  // one row a question, the last one sent: two for one key would fail the whole write
  const last = new Map(input.answers.map((a) => [a.questionId, a]));
  const save = async () => {
    const { data, error } = await db().rpc("save_run_picks", {
      p_student: studentId,
      p_run: input.runId,
      p_rows: [...last.values()].map((a) => ({
        question_id: a.questionId,
        answer: a.answer?.trim() || null,
        answered_at: a.at,
      })),
      p_grace_seconds: TRIAL_GRACE_MS / 1000,
    });
    if (error) throw new Error("Answers could not be kept");
    return data === true;
  };
  if (await save()) return true;
  const run = await getOwnedRun(input.runId, studentId);
  if (!run || run.completedAt || run.scope?.startsWith("abandoned:")) return false;
  // its Start may have come in between the two
  return run.form.waiting ? "early" : save();
}

export type Picks = Record<string, TimedAnswer>;

/** Never throws: when they cannot be read, the device's own answers stand, so a round is never lost
 *  for this. */
export async function loadPicks(runId: string): Promise<Picks> {
  const { data, error } = await db()
    .from("quiz_run_picks")
    .select("question_id, answer, answered_at")
    .eq("run_id", runId)
    .limit(400);
  if (error) console.error("[picks] not read", error.message);
  const rows = (data ?? []) as {
    question_id: string;
    answer: string | null;
    answered_at: string;
  }[];
  return Object.fromEntries(
    rows.map((r) => [r.question_id, { answer: r.answer, at: r.answered_at }])
  );
}

/** Whether an answer is kept for this run. A read that fails throws: a round must not be set aside for it. */
export async function answersKept(runId: string): Promise<boolean> {
  const { data, error } = await db()
    .from("quiz_run_picks")
    .select("question_id")
    .eq("run_id", runId)
    .not("answer", "is", null)
    .limit(1);
  if (error) throw new Error("Saved run could not be loaded");
  return !!data?.length;
}

/** A run's view as it is opened or resumed: a timed section under way comes with the answers kept so
 *  far. */
export async function openView(
  run: RunRecord,
  responses: readonly RunResponse[]
): Promise<RunView> {
  const view = buildView(run, responses);
  if (run.completedAt || run.form.grading !== "end" || run.form.waiting) return view;
  const picked = await loadPicks(run.id);
  return Object.keys(picked).length ? { ...view, picked } : view;
}

/** Pure: each question's answer to grade. `given`: when each answer sent was given; without it (an
 *  older tab) what was sent stands, and a question it says nothing of takes what was kept. */
export function answersToGrade(
  questionIds: readonly string[],
  sent: { answers: Record<string, string>; given?: Record<string, string> },
  kept: Picks
): Record<string, string> {
  return Object.fromEntries(
    questionIds.map((id) => {
      const k = kept[id];
      const at = sent.given?.[id];
      const keptIsLater =
        !!k && (at ? Date.parse(k.at ?? at) > Date.parse(at) : sent.answers[id] === undefined);
      return [id, ((keptIsLater ? k.answer : sent.answers[id]) ?? "").trim()];
    })
  );
}
