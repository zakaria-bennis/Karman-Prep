"use server";

/*
 * Server actions for the full-length exams (src/lib/exams/service.ts does the work). Every input is checked
 * with Zod; the student is the signed-in student (or an admin trying it on their own account). The test
 * switch that lifts the limits on starting works only for an admin.
 */
import { examPathSchema } from "@/lib/quiz/signals";
import { cookies } from "next/headers";
import { TEST_COOKIE, accountOf, examAccess, mayTest } from "@/lib/exams/access";
import { z } from "zod";
import { safeAuth } from "@/lib/auth/dev-auth";
import { fetchUserRole } from "@/lib/supabase/queries/admin";

import { trackServer } from "@/lib/analytics/server";
import { learnLater } from "@/lib/exams/learn-later";
import { isPlacement } from "@/lib/exams/placement";
import {
  ExamError,
  endBreak,
  examList,
  saveAnswers,
  sittingState,
  startExam,
  submitModule,
  type SittingView,
} from "@/lib/exams/service";
import { EARLIER_KEPT } from "@/lib/exams/plan";
import { examToFix, type ExamsPage } from "@/lib/exams/left-to-fix";
import { deleteSitting, findSitting } from "@/lib/exams/store";
import { followZone } from "@/lib/student/follow-zone";

export type ExamActionResult<T> =
  | { ok: true; value: T }
  /** `form`: with kind "running", the exam to go back to. */
  | { ok: false; error: string; kind?: string; form?: number };

/** The student, and what `beside` reads for them while their role is checked. It must only read: someone
 *  who is not a student is refused here, before anything read is used. */
async function studentWith<T>(
  beside: (id: string) => Promise<T>
): Promise<{ id: string; read: Promise<T> }> {
  const refused = () => new ExamError("Sign in with a student account to take an exam.", "state");
  const { userId } = await safeAuth();
  if (!userId) throw refused();
  const read = beside(userId);
  read.catch(() => undefined);
  if (!["student", "admin"].includes((await fetchUserRole(userId)) ?? "")) throw refused();
  return { id: userId, read };
}

const student = async (): Promise<string> => (await studentWith(async () => undefined)).id;

/** The time zone of their device, kept with the account. One that could not be kept never stops an exam. */
const keepZone = (id: string, zone: string) =>
  followZone(id, zone).catch((e: unknown) => console.error("[zone]", (e as Error)?.message));

const DID_NOT_GO_THROUGH = "That did not go through. Your saved answers are safe. Try again.";

function failure(error: unknown): Extract<ExamActionResult<never>, { ok: false }> {
  if (error instanceof ExamError)
    return { ok: false, error: error.message, kind: error.kind, form: error.form };
  console.error("[exams]", error instanceof Error ? error.message : error);
  // input the checks refuse will be refused again: marked, so the screen stops sending it (data
  // audit review, 2026-12-04; it was retried every 15 seconds without end). Same words as before.
  if (error instanceof z.ZodError) return { ok: false, error: DID_NOT_GO_THROUGH, kind: "invalid" };
  return { ok: false, error: DID_NOT_GO_THROUGH };
}

async function wrap<T>(work: () => Promise<T>): Promise<ExamActionResult<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    return failure(error);
  }
}

const formSchema = z.number().int().min(1).max(99);
const zoneSchema = z.string().max(64).nullable();
const moduleSchema = z.enum(["rw1", "rw2", "m1", "m2"]);
const answersSchema = z
  .array(
    z.object({
      questionId: z.string().uuid(),
      answer: z.string().max(40).nullable(),
      seconds: z.number().min(0).max(86400),
      changes: z.number().int().min(0).max(999),
      flagged: z.boolean(),
      path: examPathSchema.nullish(),
      answeredAt: z.string().datetime({ offset: true }).nullish(),
      earlier: z
        .array(
          z.object({
            answer: z.string().max(40).nullable(),
            answeredAt: z.string().datetime({ offset: true }),
          })
        )
        .max(EARLIER_KEPT)
        .optional(),
    })
  )
  .max(40);

export async function actionExamList(input: {
  timeZone: string | null;
}): Promise<ExamActionResult<ExamsPage>> {
  return wrap(async () => {
    const id = await student();
    const zone = zoneSchema.parse(input.timeZone);
    if (zone) await keepZone(id, zone);
    const list = await examList(id, await examAccess(id), new Date(), (form) =>
      learnLater(form, true)
    );
    // with the week's exams used up, or every exam taken, the page offers the mistakes left
    const over = list.next === null && list.running === null;
    const offers = over || list.hold?.why === "week";
    return { ...list, fix: offers ? await examToFix(id, list.exams) : null };
  });
}

export async function actionExamStart(input: {
  form: number;
  timeZone: string | null;
}): Promise<ExamActionResult<SittingView>> {
  return wrap(async () => {
    const { id, read } = await studentWith((who) => Promise.all([examAccess(who), accountOf(who)]));
    const form = formSchema.parse(input.form);
    const zone = zoneSchema.parse(input.timeZone);
    const [access, account] = await read;
    // before the start, which reads the day of a class in it
    if (zone && account?.timeZone !== zone) await keepZone(id, zone);
    const out = await startExam({
      studentId: id,
      form,
      access,
      timeZone: zone,
      userId: account?.id ?? null,
      now: new Date(),
    });
    // Start pressed on an exam whose time had run out: this is where it was found to have ended
    learnLater(form, out.finishedNow);
    if (isPlacement(form)) await trackServer("test_started", id, { kind: "exam" });
    return out.view;
  });
}

export async function actionExamState(input: {
  form: number;
}): Promise<ExamActionResult<SittingView | null>> {
  return wrap(async () => {
    const { id, read } = await studentWith(accountOf);
    const form = formSchema.parse(input.form);
    const state = await sittingState(id, form, (await read)?.id ?? null, new Date());
    if (state) learnLater(form, state.finishedNow);
    return state?.view ?? null;
  });
}

export async function actionExamSave(input: {
  sittingId: string;
  module: string;
  answers: unknown;
}): Promise<ExamActionResult<{ saved: number }>> {
  return wrap(async () =>
    saveAnswers({
      studentId: await student(),
      sittingId: z.string().uuid().parse(input.sittingId),
      module: moduleSchema.parse(input.module),
      answers: answersSchema.parse(input.answers),
      now: new Date(),
    })
  );
}

export async function actionExamSubmit(input: {
  sittingId: string;
  module: string;
  answers: unknown;
  /** The clock on the screen ran out; the student did not press Submit. */
  timeUp?: boolean;
}): Promise<ExamActionResult<SittingView>> {
  return wrap(async () => {
    const { id, read } = await studentWith(accountOf);
    const out = await submitModule({
      studentId: id,
      userId: (await read)?.id ?? null,
      sittingId: z.string().uuid().parse(input.sittingId),
      module: moduleSchema.parse(input.module),
      answers: answersSchema.parse(input.answers),
      timeUp: z.boolean().optional().parse(input.timeUp),
      now: new Date(),
    });
    learnLater(out.view.form, out.finishedNow);
    return out.view;
  });
}

export async function actionExamEndBreak(input: {
  sittingId: string;
}): Promise<ExamActionResult<SittingView>> {
  return wrap(async () => {
    const { id, read } = await studentWith(accountOf);
    const out = await endBreak({
      studentId: id,
      userId: (await read)?.id ?? null,
      sittingId: z.string().uuid().parse(input.sittingId),
      now: new Date(),
    });
    return out.view;
  });
}

/** Admin only: start an exam past the week's count or on a class day (a cookie on
 *  this browser). */
export async function actionExamTestSwitch(input: {
  on: boolean;
}): Promise<ExamActionResult<boolean>> {
  return wrap(async () => {
    await student();
    if (!(await mayTest())) throw new ExamError("Only an admin can use the test switch.", "state");
    const jar = await cookies();
    if (z.boolean().parse(input.on))
      jar.set(TEST_COOKIE, "1", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
    else jar.delete(TEST_COOKIE);
    return input.on;
  });
}

/** Admin only: delete your own sitting of an exam so you can take it again. */
export async function actionExamReset(input: { form: number }): Promise<ExamActionResult<boolean>> {
  return wrap(async () => {
    const id = await student();
    if (!(await mayTest())) throw new ExamError("Only an admin can reset an exam.", "state");
    const sitting = await findSitting(id, formSchema.parse(input.form));
    if (sitting) await deleteSitting(sitting.id);
    return true;
  });
}
