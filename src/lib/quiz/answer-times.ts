// When each answer of a timed module was given in this tab, on the server's clock, kept beside the
// answers themselves (workspace.ts). With the server's own copy it says which one is the newer after a
// reload or a change of device (reliability A9 and A10, 2026-12-22): exams (ExamModule.tsx) and time
// trials (kept-answers.ts).
import { emptyWorkspace, loadWorkspaces, saveWorkspaces } from "./workspace";

const key = (attemptKey: string) => `karman-quiz-times:${attemptKey}`;

function answerTimes(attemptKey: string): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(key(attemptKey)) ?? "{}");
  } catch {
    return {};
  }
}

export function keepAnswerTime(attemptKey: string, questionId: string, at: string) {
  try {
    const times = { ...answerTimes(attemptKey), [questionId]: at };
    sessionStorage.setItem(key(attemptKey), JSON.stringify(times));
  } catch {
    /* Without storage a reload shows the server's copy. */
  }
}

export function clearAnswerTimes(attemptKey: string) {
  try {
    sessionStorage.removeItem(key(attemptKey));
  } catch {
    /* Nothing stored. */
  }
}

/** An answer and when it was given (null: not known, or never answered). */
export type TimedAnswer = { answer: string | null; at: string | null };

/** Each question's newest answer, the tab's or the server's, as a module opens. The tab's memory is
 *  brought up to it, so the quiz screen shows the same one; its other marks on the question stay.
 *  `unsent`: given in this tab after the server's copy, so the server does not have it yet. */
export function settleAnswers(
  attemptKey: string,
  questionIds: readonly string[],
  server: Readonly<Record<string, TimedAnswer>>
): Record<string, TimedAnswer & { unsent: boolean }> {
  const stored = loadWorkspaces(attemptKey);
  const times = answerTimes(attemptKey);
  const out: Record<string, TimedAnswer & { unsent: boolean }> = {};
  let changed = false;
  for (const id of questionIds) {
    const mine = stored[id];
    const theirs = server[id];
    const at = times[id] ?? null;
    const newer = theirs
      ? !!at && Date.parse(at) > Date.parse(theirs.at ?? "1970-01-01")
      : !!at || !!mine?.answer;
    if (mine && newer) {
      out[id] = { answer: mine.answer, at, unsent: true };
      continue;
    }
    if (!theirs) continue;
    out[id] = { ...theirs, unsent: false };
    if (mine?.answer === theirs.answer) continue;
    stored[id] = { ...(mine ?? emptyWorkspace()), answer: theirs.answer };
    changed = true;
  }
  if (changed) saveWorkspaces(attemptKey, stored);
  return out;
}
