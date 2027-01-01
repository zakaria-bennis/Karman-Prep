// Two windows open on the same words: the second save wrote over the first without a word. A form that saves a whole
// text sends what it opened with, and the action refuses when that is no longer what is stored.

/** Said where he saves; what he typed stays in the box. */
export const CHANGED =
  "This changed in another window after you opened it, so yours is not saved. Copy what you typed, reload the page, and put it in again.";

export type Saved = { ok: true } | { ok: false; error: string };

/** One value, however it is stored: nothing and the empty text are the same, and the order of keys says nothing. */
function plain(value: unknown): unknown {
  if (value === null || value === undefined || value === "") return null;
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value !== "object") return value;
  const kept = Object.entries(value as Record<string, unknown>)
    .map(([k, v]) => [k, plain(v)] as const)
    .filter(([, v]) => v !== null)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  return kept.length ? kept : null;
}
export const sameWords = (a: unknown, b: unknown) =>
  JSON.stringify(plain(a)) === JSON.stringify(plain(b));

/** Whether saving `next` would wipe what somebody else saved since `was` was opened. */
export const wouldWipe = (was: unknown, stored: unknown, next: unknown) =>
  !sameWords(was, stored) && !sameWords(next, stored);
