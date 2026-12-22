import "server-only";
/*
 * One question from the ask bar, from the check that it may be asked to the answer. A student may ask only
 * about a question in their own run whose explanation they can already read: answered, and in practice
 * graded as it goes or in a finished test. So the bar can never give away a question still open.
 */
import { getPlan } from "@/lib/plans";
import { getOwnedRun, loadResponses } from "@/lib/assembler/run-store";
import { alertUrgent } from "@/lib/chat-assistant/alert";
import { answerAsk, type AskTutor } from "./claude";
import { takeAsk } from "./limit";
import { askMessages, dailyAsks, questionAskOn, questionBrief, type AskInput } from "./model";

export type AskResult =
  | { ok: true; reply: string; left: number }
  | { ok: false; why: "off" | "closed" | "limit" | "error" };

export async function askAboutQuestion(
  studentId: string,
  input: AskInput,
  ask?: AskTutor
): Promise<AskResult> {
  if (!questionAskOn(process.env)) return { ok: false, why: "off" };
  const run = await getOwnedRun(input.runId, studentId);
  if (!run || (run.form.grading !== "instant" && !run.completedAt))
    return { ok: false, why: "closed" };
  const snap = run.snapshots.find((s) => s.student?.id === input.questionId);
  const answered = (await loadResponses(run.id)).find((r) => r.questionId === input.questionId);
  if (!snap || !answered) return { ok: false, why: "closed" };

  // a plan that could not be read counts as Free: the lower limit, never none
  const plan = await getPlan(studentId)
    .then((p) => p.planId)
    .catch(() => "free" as const);
  const taken = await takeAsk(studentId, dailyAsks(plan));
  if (!taken.ok) return { ok: false, why: taken.why };

  const answer = await answerAsk(
    questionBrief(
      snap,
      { answer: answered.studentAnswer, correct: answered.isCorrect },
      input.seed
    ),
    askMessages(input),
    ask
  );
  if (!answer) {
    await taken.giveBack();
    return { ok: false, why: "error" };
  }
  if (answer.urgent)
    await alertUrgent([
      "A student wrote something in the ask bar under a practice question, and the assistant judged that a person should be told at once.",
      "",
      `Student account: ${studentId}`,
      "What they wrote is not stored or copied here. The assistant told them to call or text 988, or 911 in an emergency, and to tell a trusted adult.",
    ]);
  return { ok: true, reply: answer.reply, left: taken.left };
}
