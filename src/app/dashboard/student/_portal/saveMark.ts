// Saves a bookmark or a tutor flag changed in the Mistake Log, through the quiz engine's own actions
// (src/app/learn/saved-question-actions.ts), so the tutor sees a flag wherever it was made. Only a
// real answer carries a question id; the design page's made-up ones are kept on the page alone.
// It answers whether the mark was kept, so a failed one is put back and said (sweep, 2026-12-09).
import {
  actionFlagForTutor,
  actionRemoveTutorFlag,
  actionSetBookmark,
} from "@/app/learn/saved-question-actions";
import type { Listed } from "./mistakeLogData";
import type { Marked } from "./MistakeLogViews";

/** The words for a mark or an outfit that did not save (Settings' Disconnect says the same). */
export const NOT_SAVED = "That didn't work. Try again.";

export function saveMark(q: Listed, was: Marked, now: Marked): Promise<boolean> {
  const questionId = q.questionId;
  if (!questionId) return Promise.resolve(true);
  const run = async () => {
    if (now.flagged && !was.flagged) {
      await actionFlagForTutor({ questionId, nodeId: null, note: null });
      return;
    }
    if (was.flagged && !now.flagged) await actionRemoveTutorFlag({ questionId });
    if (was.bookmarked !== now.bookmarked && !now.flagged)
      await actionSetBookmark({ questionId, on: now.bookmarked });
  };
  return run().then(
    () => true,
    (e: unknown) => {
      console.error("[mistake log] could not save the mark", e);
      return false;
    }
  );
}
