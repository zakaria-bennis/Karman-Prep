/* Server only. The result of an exam whose four modules are over, from its graded answers. */
import "server-only";
import { readNotes } from "@/lib/student-memory/store";
import { dayKey } from "@/lib/student/streak";
import { gradedAnswers } from "./grading";
import { heldSkills } from "./held";
import { examHistory } from "./history";
import {
  MODULE_ORDER,
  finishedOn,
  minutesUsed,
  moduleOf,
  type ModuleKey,
  type SittingPlan,
} from "./plan";
import type { ReadQuestions } from "./question-reader";
import { buildResult, type ExamResult } from "./result";
import { paceNorms, type SittingRecord } from "./store";

export async function resultOf(
  sitting: SittingRecord,
  plan: SittingPlan,
  userId: string | null,
  now: Date,
  read: ReadQuestions
): Promise<ExamResult> {
  const answers = await gradedAnswers(sitting, plan, MODULE_ORDER, read);
  const route = (key: "rw2" | "m2") =>
    moduleOf(plan, key).kind === "harder" ? "harder" : "easier";
  // the exam is dated when it ended, not when it was found to have ended
  const ended = finishedOn(plan, now);
  const [{ others, last }, notes, norms] = await Promise.all([
    examHistory(sitting, ended),
    userId ? readNotes(userId) : [],
    paceNorms(),
  ]);
  const result = buildResult({
    form: sitting.form,
    answers,
    routes: { reading: route("rw2"), math: route("m2") },
    minutes: Object.fromEntries(
      MODULE_ORDER.map((key) => [key, minutesUsed(moduleOf(plan, key))])
    ) as Record<ModuleKey, number>,
    previousTotal: last?.total ?? null,
    others,
    completedAt: ended,
    now,
    norms,
  });
  const held = heldSkills(answers, notes, last && dayKey(last.at));
  if (held.length) result.held = held;
  return result;
}
