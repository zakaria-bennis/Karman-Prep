// The homework a status names, set with it: both go, or neither does. It is set once nothing else can refuse the
// status, before the email, and taken back when the email did not go.
import "server-only";
import { takeBackPress } from "@/lib/tutor-portal/give";
import { actionAssign } from "./actions";

export type WithHomework = { skillIds: string[]; dueOn: string };
/** What came of it: how many pieces were given, and the ones they had already. */
export type HomeworkDone = { value: number; had?: string[] };

export function homeworkWith(
  by: string,
  to: { id: string; clerkId: string },
  work: WithHomework | undefined
) {
  const send = crypto.randomUUID();
  let done: HomeworkDone | null = null;
  return {
    /** Null once it is set, or why it was not. */
    async set(): Promise<string | null> {
      if (!work) return null;
      const r = await actionAssign({ studentClerkId: to.clerkId, ...work, send }).catch(() => null);
      if (!r?.ok) return `${r?.error ?? "The homework wasn't set."} Nothing was sent.`;
      done = { value: r.value, ...(r.had && { had: r.had }) };
      return null;
    },
    async undo(): Promise<void> {
      if (!done) return;
      done = null;
      await takeBackPress({ by, to: to.id, work: work!, send });
    },
    done: () => done,
  };
}
export type Homework = Pick<ReturnType<typeof homeworkWith>, "set" | "undo">;
