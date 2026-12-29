// A bookmark set or taken off during an exam, kept in this tab until the exam's own save has it. Answers
// survive a reload the same way (workspace.ts, answer-times.ts): the save runs every few seconds, and a
// reload before it once lost the mark. Once saved it is forgotten here, so what another device does to
// the same question later stands.
const key = (attemptKey: string) => `karman-quiz-marks:${attemptKey}`;

/** By question: on, or taken off. */
export type KeptMarks = Record<string, boolean>;

export function keptMarks(attemptKey: string): KeptMarks {
  try {
    return JSON.parse(sessionStorage.getItem(key(attemptKey)) ?? "{}");
  } catch {
    return {};
  }
}

function put(attemptKey: string, marks: KeptMarks) {
  try {
    if (Object.keys(marks).length) sessionStorage.setItem(key(attemptKey), JSON.stringify(marks));
    else sessionStorage.removeItem(key(attemptKey));
  } catch {
    /* Without storage a reload shows the server's copy. */
  }
}

export const keepMark = (attemptKey: string, questionId: string, on: boolean) =>
  put(attemptKey, { ...keptMarks(attemptKey), [questionId]: on });

/** These were saved: one changed again since is still to be saved. */
export function marksSaved(
  attemptKey: string,
  saved: readonly { questionId: string; flagged: boolean }[]
) {
  const marks = keptMarks(attemptKey);
  if (!Object.keys(marks).length) return;
  for (const { questionId, flagged } of saved)
    if (marks[questionId] === flagged) delete marks[questionId];
  put(attemptKey, marks);
}

export const clearMarks = (attemptKey: string) => put(attemptKey, {});
