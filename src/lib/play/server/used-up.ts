/*
 * Server only. An endless run always has one more question. Once the plan's last one is answered, that question can
 * never be counted: this says so, and the quiz offers the way on in its place (blind tests, 2027-01-01: a student
 * worked it out, and its answer was thrown away; then again from "Keep going", and from a page whose count was old).
 */
import { loadQuizAccess } from "@/lib/assembler/plan-gate";
import { usedQuestionsMessage } from "@/lib/assembler/plan-limit";
import type { RunView } from "@/lib/assembler/run-types";

/** What to say in place of the run's open question, when the plan has none left for it. */
export async function usedUpIn(clerkId: string, view: RunView): Promise<string | undefined> {
  if (view.completedAt || !view.scope?.startsWith("endless:")) return undefined;
  // one just begun: its start has asked already
  if (!Object.keys(view.reviews).length) return undefined;
  // not read: the next answer is refused, as before
  const access = await loadQuizAccess(clerkId).catch(() => null);
  return access?.questionsLeft === 0 ? usedQuestionsMessage(access.questionLimit) : undefined;
}
