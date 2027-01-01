// The answers of a set that is not finished, kept on this device and not only in this tab: a browser that
// dies with no connection (an empty battery, a phone closing it) takes the tab's memory along, and the
// answers given since the connection went were lost (wave 1, 2027-01-01). Only the letter or the number and
// the moment it was given, for a few days. The set's own id names them, so another student on the same
// computer never meets them.
import type { TimedAnswer } from "./answer-times";

const PREFIX = "karman-kept-answers:";
const KEEP_MS = 4 * 24 * 60 * 60_000;

/** An answer, and what the student had there before it: should the set have ended between the two, that one counts. */
export type KeptAnswer = TimedAnswer & { earlier?: TimedAnswer[] };
type Kept = { saved: number; answers: Record<string, KeptAnswer> };
/** How many answers before it are kept for one question. */
const EARLIER = 12;

function read(key: string): Kept | null {
  try {
    const kept = JSON.parse(localStorage.getItem(key) ?? "null") as Kept | null;
    return kept && typeof kept.answers === "object" ? kept : null;
  } catch {
    return null;
  }
}

/** What this device holds of a set: each answer, and when it was given (null when not known). */
export const keptOnDevice = (attemptKey: string): Record<string, KeptAnswer> =>
  read(PREFIX + attemptKey)?.answers ?? {};

/** Keeps one answer, or that it was cleared. */
export function keepOnDevice(attemptKey: string, questionId: string, answer: TimedAnswer) {
  try {
    forgetOld();
    const kept = keptOnDevice(attemptKey);
    const before = kept[questionId];
    const earlier = [...(before?.earlier ?? [])];
    if (before?.at) earlier.push({ answer: before.answer, at: before.at });
    const now = earlier.length ? { ...answer, earlier: earlier.slice(-EARLIER) } : answer;
    const answers = { ...kept, [questionId]: now };
    localStorage.setItem(PREFIX + attemptKey, JSON.stringify({ saved: Date.now(), answers }));
  } catch {
    /* Without storage the tab's own memory and the server's copy are what there is. */
  }
}

/** The set is in: nothing of it is kept here any more. */
export function forgetOnDevice(attemptKey: string) {
  try {
    localStorage.removeItem(PREFIX + attemptKey);
  } catch {
    /* Nothing stored. */
  }
}

/** A set never finished is forgotten after a few days. */
function forgetOld() {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(PREFIX)) continue;
    const saved = read(key)?.saved ?? 0;
    if (Date.now() - saved > KEEP_MS) localStorage.removeItem(key);
  }
}
