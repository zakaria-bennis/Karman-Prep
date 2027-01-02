// Answers on this device that the exam did not take, because the module was handed in on another one: the student is
// told how many, and not left to find "No answer" in the result (wave 1, 2027-01-01).
import { COUNTS_AFTER_RESULT_MS } from "@/lib/exams/plan";
import type { ExamAnswerInput, SittingView } from "@/lib/exams/service";

type Module = Extract<SittingView, { stage: "module" }>;
type Sent = Pick<ExamAnswerInput, "questionId" | "answeredAt">;

/** How many of `answers`, sent after `from` was handed in elsewhere, do not count. `saved`: when each answer Karman
 *  has from this device was given. One given before the hand-in counts however late it comes (lib/exams/keep-late.ts),
 *  but not long after the exam had its result. */
export function uncounted(
  from: Module,
  answers: readonly Sent[],
  saved: Readonly<Record<string, string | null | undefined>>,
  now: SittingView
): number {
  const ended = Date.parse(now.ended?.[from.module.key] ?? "");
  const over = Date.parse(now.ended?.m2 ?? "");
  const tooLate = now.stage === "done" && Date.parse(now.serverNow) > over + COUNTS_AFTER_RESULT_MS;
  return answers.filter(({ questionId, answeredAt }) => {
    if (!answeredAt) return false;
    const had = questionId in saved ? saved[questionId] : from.module.saved[questionId]?.answeredAt;
    if (had && Date.parse(had) >= Date.parse(answeredAt)) return false;
    return tooLate || Date.parse(answeredAt) > ended;
  }).length;
}
