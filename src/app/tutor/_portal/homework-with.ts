// The homework a status names, set with it: both go, or neither does. It is set once nothing else can refuse the
// status, before the email, and taken back when the email did not go.
import "server-only";
import { givenByPress, takeBackPress } from "@/lib/tutor-portal/give";
import { actionAssign } from "./actions";

export type WithHomework = { skillIds: string[]; dueOn: string };
/** What came of it: how many pieces were given, and the ones they had already. */
export type HomeworkDone = { value: number; had?: string[] };

export function homeworkWith(
  by: string,
  to: { id: string; clerkId: string },
  work: WithHomework | undefined,
  /** The status it goes with: two pages sending the same one set it once, and sent again with other homework it sets
   *  that in place of the first. */
  send: string = crypto.randomUUID()
) {
  let done: HomeworkDone | null = null;
  const press = { by, to: to.id, send };
  /** Set by an earlier press of the same status, which may have gone. Null: this one changed nothing. */
  let before: Awaited<ReturnType<typeof givenByPress>> = null;
  const undo = async (): Promise<void> => {
    if (before && (work || before.length)) await takeBackPress(press, before);
    before = done = null;
  };
  return {
    /** Null once it is set, or why it was not. */
    async set(): Promise<string | null> {
      before = await givenByPress(press).catch(() => null);
      if (!before) return NOT_SET;
      const stays = before.filter((h) => work?.skillIds.includes(h.target_id!));
      if (stays.length < before.length && !(await takeBackPress(press, stays))) return NOT_SET;
      if (!work) return null;
      const r = await actionAssign({ studentClerkId: to.clerkId, ...work, send }).catch(() => null);
      if (!r?.ok) {
        await undo();
        return `${r?.error ?? "The homework wasn't set."} Nothing was sent.`;
      }
      done = { value: r.value, ...(r.had && { had: r.had }) };
      return null;
    },
    undo,
    /** The parents have the earlier press's words: so is the homework, if that one set any. */
    async asEarlier(): Promise<void> {
      if (before?.length) await undo();
    },
    done: () => done,
  };
}
const NOT_SET = "The homework wasn't set. Nothing was sent.";
export type Homework = Pick<ReturnType<typeof homeworkWith>, "set" | "undo">;
