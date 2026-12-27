/* The hints of a question in a run, read from the copy of it the run keeps. Pure. */
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import type { RunRecord } from "@/lib/assembler/run-types";
import { hintsOf, type HintsGiven } from "./hints";

export const hintsIn = (snap: CatalogDeliverySnapshot) =>
  hintsOf({
    hint: snap.student.hint,
    explanation_parts: snap.review.explanation_parts,
    correct_answer: snap.answer.correctAnswer,
    answer_choices: snap.student.answer_choices,
  });

/** Practice only: never a test, and never the Daily 10 (src/lib/quiz/mode.ts). */
export const givesHints = (run: Pick<RunRecord, "form" | "kind">) =>
  run.form.grading === "instant" && run.kind !== "daily-ten";

/** The hints already open on a question, for a page that was reloaded. */
export function hintsOpen(run: RunRecord, snap: CatalogDeliverySnapshot): HintsGiven | null {
  const taken = run.hintsTaken?.[snap.binding.questionId] ?? 0;
  if (!taken || !givesHints(run)) return null;
  const hints = hintsIn(snap);
  return hints.length ? { hints, taken: Math.min(taken, hints.length) } : null;
}
