/* Server only. The hints of a practice question, opened one at a time before it is answered. The first
   press brings every hint the question has, so the next ones open at once; each press is noted on the run,
   and an answer given after one does not count as known (runs.ts, answerQuestion). */
import { z } from "zod";
import { MOST_HINTS, type HintsGiven } from "@/lib/hints/hints";
import { givesHints, hintsIn } from "@/lib/hints/of-run";
import { getOwnedRun, loadResponses, noteHintTaken } from "./run-store";
import { questionOf } from "./run-questions";
import { sectionQuestionIds } from "./run-view";

export const hintSchema = z
  .object({
    runId: z.string().uuid(),
    questionId: z.string().uuid(),
    /** How many hints are open with this press. */
    count: z.number().int().min(1).max(MOST_HINTS),
  })
  .strict();

export async function takeHint(
  clerkId: string,
  raw: z.input<typeof hintSchema>
): Promise<HintsGiven> {
  const { runId, questionId, count } = hintSchema.parse(raw);
  const answered = loadResponses(runId);
  answered.catch(() => undefined);
  const run = await getOwnedRun(runId, clerkId);
  if (!run || run.completedAt || !givesHints(run))
    throw new Error("Practice session is unavailable");
  const done = new Set((await answered).map((r) => r.questionId));
  const open = sectionQuestionIds(run, 0).find((id) => !done.has(id));
  const snap = open === questionId ? await questionOf(run, questionId) : null;
  if (!snap) throw new Error("Question is not next in this session");
  const hints = hintsIn(snap);
  if (!hints.length) throw new Error("Question has no hint");
  const taken = Math.min(hints.length, Math.max(count, run.hintsTaken?.[questionId] ?? 0));
  if (!(await noteHintTaken(run, questionId, taken)))
    throw new Error("Practice session is unavailable");
  return { hints, taken };
}
