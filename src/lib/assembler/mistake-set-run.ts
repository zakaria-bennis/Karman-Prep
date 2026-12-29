/*
 * A mistake set as a run (src/lib/play/mistake-set.ts chooses it): graded at its end, all at once. Pure.
 * A question left blank in one is no answer: it is never saved as one, so the mistake stays as it was, still to
 * fix, with its old date and not one more miss, wherever answers are counted. The run remembers which were blank,
 * and its ending shows them with the rest.
 */
import type { RunRecord, RunResponse } from "./run-types";
import { snapshotMap } from "./run-view";

/** The answers saved for a run, and the questions a mistake set was handed in without, in the set's order. */
export function withBlanks(run: RunRecord, saved: readonly RunResponse[]): RunResponse[] {
  const has = new Set(saved.map((r) => r.questionId));
  const blank = new Set((run.form.blank ?? []).filter((id) => !has.has(id)));
  if (!blank.size) return [...saved];
  const snapshots = snapshotMap(run);
  const left = run.form.sections.flatMap((section) =>
    section.questionIds.flatMap((questionId, ordinal): RunResponse[] => {
      const snap = blank.has(questionId) && snapshots.get(questionId);
      if (!snap) return [];
      return [
        {
          ordinal,
          sectionKey: section.key,
          questionId,
          skillId: snap.binding.catalogSkillId,
          difficulty: snap.student.difficulty_level,
          studentAnswer: "",
          isCorrect: false,
          usedHint: false,
          seconds: 0,
          answeredAt: run.completedAt ?? run.startedAt,
          levelBefore: null,
          levelAfter: null,
        },
      ];
    })
  );
  return [...saved, ...left].sort((a, b) => a.ordinal - b.ordinal);
}
