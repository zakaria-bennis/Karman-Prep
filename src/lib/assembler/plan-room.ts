/*
 * Server only. What still fits a plan with a question limit (Free), and saving an answer on one. A
 * question the student has answered before is counted already, so it always fits; new ones fit while
 * the plan has questions left. A plan without a limit passes straight through, with nothing read.
 */
import { countedQuestionIds } from "@/lib/plans";
import { inHandInTurn } from "./hand-in-turn";
import { assertStillLeft, type QuizAccess } from "./plan-gate";

type Left = Pick<QuizAccess, "questionsLeft" | "freeFrom">;

/** Pure: of `ids`, in order, those counted already and the first `left` new ones. */
export function fitting(
  ids: readonly string[],
  counted: ReadonlySet<string>,
  left: number
): Set<string> {
  const fresh = [...new Set(ids)].filter((id) => !counted.has(id)).slice(0, left);
  return new Set([...ids.filter((id) => counted.has(id)), ...fresh]);
}

/** The ones of `ids`, first come first, that fit what the plan has left; null when all of them do. `held`: questions
 *  spoken for by other work already begun (play/server/mistake-homework.ts), new ones of which take their room first. */
export async function idsThatFit(
  clerkId: string,
  { questionsLeft, freeFrom }: Left,
  ids: readonly string[],
  held: ReadonlySet<string> = new Set()
): Promise<Set<string> | null> {
  if (questionsLeft === null || ids.length + held.size <= questionsLeft) return null;
  const counted = await countedQuestionIds(clerkId, freeFrom);
  let left = questionsLeft;
  for (const id of held) if (!counted.has(id)) left -= 1;
  return fitting(ids, new Set([...counted, ...held]), Math.max(0, left));
}

/** Saves an answer. On a plan with a limit it takes the student's turn (hand-in-turn.ts, shared with
 *  their time trials), so what is left is read after the answer before it was counted. `access` is null
 *  for an answer that does not count. */
export async function saveInTurn<T>(
  clerkId: string,
  access: Pick<QuizAccess, "questionLimit" | "freeFrom"> | null,
  save: () => Promise<T>
): Promise<T> {
  if (!access || access.questionLimit === null) return save();
  return inHandInTurn(clerkId, async () => {
    await assertStillLeft(clerkId, access);
    return save();
  });
}
