"use server";

import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";
import {
  answerQuestion,
  answerSchema,
  openDailyTen,
  resumeRun,
  sectionSchema,
  startDiagnostic,
  startDomainQuiz,
  startPracticeSet,
  submitSection,
} from "@/lib/assembler/runs";
import { PlanLimitError } from "@/lib/assembler/plan-gate";
import { hintSchema, takeHint } from "@/lib/assembler/run-hints";
import { startTimeTrial, trialSectionSchema } from "@/lib/assembler/time-trial-run";
import type { RunView } from "@/lib/assembler/run-types";
import { trackServer } from "@/lib/analytics/server";
import { saveSignals } from "@/lib/assembler/signals-store";
import { PaceError, assertAnswerPace, assertStartPace } from "@/lib/assembler/pace-guard";

async function studentId(): Promise<string> {
  const { userId } = await safeAuth();
  if (!userId || !["student", "admin"].includes((await fetchUserRole(userId)) ?? "")) {
    throw new Error("Student access required");
  }
  return userId;
}

/** The student, once it is seen they are not opening quizzes faster than a person would. */
async function paced(): Promise<string> {
  const id = await studentId();
  await assertStartPace(id);
  return id;
}

export type RunActionResult<T> =
  | { ok: true; value: T }
  /** `gone`: the run is not this student's, or not there (play/openActivity.ts lets a kept one go). */
  | { ok: false; error: string; limit?: boolean; gone?: true };

/** Never show database or stack details to a student. */
function failure(error: unknown): { ok: false; error: string; limit?: boolean; gone?: true } {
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
  return { ok: false, error: "We could not finish that. Your saved answers are safe. Try again." };
}

async function wrap<T>(work: () => Promise<T>): Promise<RunActionResult<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    return failure(error);
  }
}

export async function actionOpenDailyTen() {
  return wrap(async () => openDailyTen(await studentId()));
}

export async function actionStartPracticeSet(input: { skillId: string }) {
  return wrap(async () =>
    startPracticeSet(
      await paced(),
      z.object({ skillId: z.string().min(1).max(160) }).parse(input).skillId
    )
  );
}

export async function actionStartDomainQuiz(input: { domainId: string }) {
  return wrap(async () =>
    startDomainQuiz(
      await paced(),
      z.object({ domainId: z.string().min(1).max(60) }).parse(input).domainId
    )
  );
}

export async function actionStartTimeTrial(input: { section: string }) {
  return wrap(async () =>
    startTimeTrial(
      await studentId(),
      z.object({ section: trialSectionSchema }).parse(input).section
    )
  );
}

/** `ahead`: made ready before the student presses Start (components/level-check/ahead.ts). */
export async function actionStartDiagnostic(input: { ahead?: boolean } = {}) {
  return wrap(async () => {
    const { ahead } = z.object({ ahead: z.boolean().optional() }).strict().parse(input);
    const id = await studentId();
    const view = await startDiagnostic(id);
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

export async function actionAnswerRunQuestion(input: z.input<typeof answerSchema>) {
  return wrap(async () => {
    // faster than a person can read and answer: the next answer waits out the minute. The pace is
    // read beside the role (it only reads; speed pass, 2026-12-03), and a caller who is not a
    // student is refused as such either way.
    const { userId } = await safeAuth();
    if (!userId) throw new Error("Student access required");
    const [role, pace] = await Promise.allSettled([
      fetchUserRole(userId),
      assertAnswerPace(userId),
    ]);
    if (role.status === "rejected") throw role.reason;
    if (!["student", "admin"].includes(role.value ?? ""))
      throw new Error("Student access required");
    if (pace.status === "rejected") throw pace.reason;
    return answerQuestion(userId, answerSchema.parse(input));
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
