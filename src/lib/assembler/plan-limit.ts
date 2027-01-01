/*
 * Pure, safe anywhere (client too). How an answer-saving action says "the Free plan's limit is
 * reached": server actions return this value instead of throwing, because Next hides thrown
 * messages in production. The client shows the upgrade prompt (`UpgradePrompt`) when it sees it.
 */

/** A limited plan's questions are used. `limit`: how many the student had (QuizAccess.questionLimit), a number of its
 *  own after a school's time ended. */
export const usedQuestionsMessage = (limit: number | null) =>
  limit === null
    ? "You have used the Free plan's questions."
    : `You have used the Free plan's ${limit} questions.`;
/** The limit in such a message; undefined for any other. */
export function usedLimit(text: string): number | undefined {
  const found = /^You have used the Free plan's (\d+) questions\.$/.exec(text);
  return found ? Number(found[1]) : undefined;
}

/** A core plan's practice set has nothing here, but Pro's pool does: the questions left are level 7,
 *  which is Pro's (founder, 2026-11-29). The client shows the Pro lock instead of an empty set. */
export const HARDEST_MESSAGE = "The questions left here are level 7, which comes with Pro.";

/** Free has questions left, but fewer than a time trial asks. */
export const fewQuestionsMessage = (left: number, needed: number) =>
  `You have ${left} free ${left === 1 ? "question" : "questions"} left, and a time trial needs at least ${needed}. You can still use ${left === 1 ? "it" : "them"} in a practice set.`;
export const isFewQuestions = (text: string) => /^You have \d+ free questions? left/.test(text);

export class PlanLimitError extends Error {}

/** A new time trial needs `needed` questions left on a limited plan; with fewer, the student is told how
 *  many they have. */
export function assertEnoughForTrial(
  { questionsLeft, questionLimit }: { questionsLeft: number | null; questionLimit: number | null },
  needed: number
): void {
  if (questionsLeft === 0) throw new PlanLimitError(usedQuestionsMessage(questionLimit));
  if (questionsLeft !== null && questionsLeft < needed)
    throw new PlanLimitError(fewQuestionsMessage(questionsLeft, needed));
}

export type PlanLimitResult = { planLimit: true; message: string };

export function isPlanLimit(value: unknown): value is PlanLimitResult {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as { planLimit?: unknown }).planLimit === true
  );
}

/** Runs an answer-saving step; a PlanLimitError becomes a PlanLimitResult, anything else throws. */
export async function withPlanLimit<T>(work: () => Promise<T>): Promise<T | PlanLimitResult> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof PlanLimitError) return { planLimit: true, message: error.message };
    throw error;
  }
}
