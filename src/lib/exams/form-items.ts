/*
 * A stored exam's questions (exam_form_items rows) as each module's list, in the order a sitting serves
 * them. The order is the stored position, and only the position: the build puts every module in the
 * real SAT's order (src/lib/exams/build-twenty.ts), so a sitting must never serve the rows in the order
 * the database happens to send them.
 */
import type { FormItems } from "./plan";
import type { FormItemRow } from "./rebuild";

const emptyItems = (): FormItems => ({
  reading: {
    module1: { questionIds: [], trialIds: [] },
    easier: { questionIds: [], trialIds: [] },
    harder: { questionIds: [], trialIds: [] },
  },
  math: {
    module1: { questionIds: [], trialIds: [] },
    easier: { questionIds: [], trialIds: [] },
    harder: { questionIds: [], trialIds: [] },
  },
});

/** Each module's question ids by stored position, and its trial ids in the same order. */
export function formItemsFrom(rows: readonly FormItemRow[]): FormItems {
  const out = emptyItems();
  for (const row of [...rows].sort((a, b) => a.position - b.position)) {
    const slot = out[row.section][row.module];
    slot.questionIds.push(row.question_id);
    if (row.trial) slot.trialIds.push(row.question_id);
  }
  return out;
}
