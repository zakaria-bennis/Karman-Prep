"use server";

import { z } from "zod";
import {
  answerQuestion,
  answerSchema,
  openDailyTen,
  resumeRun,
  sectionSchema,
  startDiagnostic,
  startPracticeSet,
  submitSection,
} from "@/lib/assembler/runs";
import { loadQuizAccess, PlanLimitError } from "@/lib/assembler/plan-gate";
import { FREE_QUESTIONS_MESSAGE } from "@/lib/assembler/plan-limit";
import { nearLimitSchema } from "@/lib/quiz/near-limit";
import { hintSchema, takeHint } from "@/lib/assembler/run-hints";
import type { RunView } from "@/lib/assembler/run-types";
import { trackServer } from "@/lib/analytics/server";
import { saveSignals } from "@/lib/assembler/signals-store";
import { PaceError } from "@/lib/assembler/pace-guard";
import { PRACTICE_ENDED, PRACTICE_OVER } from "@/lib/play/nothing-to-review";
import { starting, studentId } from "@/lib/play/server/student-id";

export type RunActionResult<T> =
  | { ok: true; value: T }
  /** `gone`: the run is not this student's, or not there (play/openActivity.ts lets a kept one go).
   *  `passing`: nothing was refused, something failed, and the same again may go through (hand-in.ts). */
  | { ok: false; error: string; limit?: boolean; gone?: true; passing?: true };

/** Never show database or stack details to a student. */
function failure(error: unknown): Extract<RunActionResult<never>, { ok: false }> {
  if (error instanceof PlanLimitError) return { ok: false, error: error.message, limit: true };
  const message = error instanceof Error ? error.message : "";
  console.error("[quiz runs]", message);
  // no such run for this student (never theirs, or not there): a tab reopening it lets it go
  if (message === "Practice session is unavailable")
    return {
      ok: false,
      error: "We could not finish that. Your saved answers are safe. Try again.",
      gone: true,
    };
  // a practice in class that ended: a tab reopening it lets it go too
  if (message === PRACTICE_OVER) return { ok: false, error: PRACTICE_ENDED, gone: true };
  if (error instanceof PaceError)
    return { ok: false, error: "That was very fast. Take a minute, then carry on." };
  if (message === "Student access required")
    return { ok: false, error: "Sign in with a student account to practice." };
  if (message === "No distinct approved questions are available")
    return { ok: false, error: "Not enough questions here yet. Try another skill." };
  if (message === "Question is not next in this session")
    return {
      ok: false,
      error: "This question was already answered in another tab. Reload to continue.",
    };
  return {
    ok: false,
    error: "We could not finish that. Your saved answers are safe. Try again.",
    passing: true,
  };
}

async function wrap<T>(work: () => Promise<T>): Promise<RunActionResult<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    return failure(error);
  }
}

export async function actionOpenDailyTen() {
  return wrap(async () => {
    const { id, allowed } = await starting("none");
    return openDailyTen(id, allowed);
  });
}

export async function actionStartPracticeSet(input: { skillId: string }) {
  return wrap(async () => {
    const { id, allowed } = await starting();
    const { skillId } = z.object({ skillId: z.string().min(1).max(160) }).parse(input);
    return startPracticeSet(id, skillId, allowed);
  });
}

/** `ahead`: made ready before the student presses Start (components/level-check/ahead.ts). */
export async function actionStartDiagnostic(input: { ahead?: boolean } = {}) {
  return wrap(async () => {
    const { ahead } = z.object({ ahead: z.boolean().optional() }).strict().parse(input);
    const { id, allowed } = await starting("none");
    const view = await startDiagnostic(id, allowed);
    if (!ahead) await trackServer("test_started", id, { kind: "diagnostic" });
    return view;
  });
}

/** Start was pressed on a level check made ready ahead: the analytics funnel's step. */
export async function actionDiagnosticBegun() {
  return wrap(async () => trackServer("test_started", await studentId(), { kind: "diagnostic" }));
}

export async function actionResumeRun(input: { runId: string }) {
  return wrap(async () => {
    const id = z.object({ runId: z.string().uuid() }).parse(input).runId;
    // the server's clock beside the run, so a reopened time trial counts down from its real start
    return { ...(await resumeRun(await studentId(), id)), serverNow: new Date().toISOString() };
  });
}

/** An endless run always has one more question. When the answer just saved was the plan's last, that one can never be
 *  counted: this says so, and the quiz offers the way on in its place (blind test, 2027-01-01: a student worked
 *  it out, and its answer was thrown away). */
async function usedUp(
  id: string,
  graded: Awaited<ReturnType<typeof answerQuestion>>,
  near: boolean | undefined
): Promise<string | undefined> {
  if (!near) return undefined;
  if (!("view" in graded) || graded.view.completedAt) return undefined;
  if (!graded.view.scope?.startsWith("endless:")) return undefined;
  // not read: the next answer is refused, as before
  const access = await loadQuizAccess(id).catch(() => null);
  return access?.questionsLeft === 0 ? FREE_QUESTIONS_MESSAGE : undefined;
}

export async function actionAnswerRunQuestion(
  input: z.input<typeof answerSchema> & z.input<typeof nearLimitSchema>
) {
  return wrap(async () => {
    // faster than a person can read and answer: the next answer waits out the minute
    const { id, allowed } = await starting("answer");
    const graded = await answerQuestion(id, answerSchema.parse(input), allowed);
    return { ...graded, usedUp: await usedUp(id, graded, nearLimitSchema.parse(input).nearLimit) };
  });
}

/** A press of Hint, before the question is answered. */
export async function actionTakeHint(input: z.input<typeof hintSchema>) {
  return wrap(async () => takeHint(await studentId(), hintSchema.parse(input)));
}

export async function actionSubmitRunSection(
  input: z.input<typeof sectionSchema>
): Promise<RunActionResult<RunView>> {
  return wrap(async () => submitSection(await studentId(), sectionSchema.parse(input)));
}

/** How questions of a run were answered, as the browser saw it (time worked, time away, changes
 *  of mind, the calculator and so on; src/lib/quiz/signals.ts). Never needed for the quiz to go
 *  on: a failure here is quiet. */
export async function actionNoteAnswerSignals(input: unknown) {
  return wrap(async () => saveSignals(await studentId(), input));
}
