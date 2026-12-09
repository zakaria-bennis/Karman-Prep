// A bookmarked question's kept calculator, as the pages outside the calculator see it: whether
// one is waiting, and dropping it when the bookmark goes. The calculator's own code keeps and
// restores it (src/components/calculator/host/calculator-memory.ts); this file only reads and
// trims the same list in this browser's localStorage, so a page can ask without loading the
// calculator. Nothing here reaches the server.

export const SAVED_CALCULATORS_KEY = "karman.calculator.saved";

/** The stored list: [question id, calculator state] pairs, oldest first. */
function read(): [string, unknown][] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SAVED_CALCULATORS_KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((p): p is [string, unknown] => Array.isArray(p) && typeof p[0] === "string")
      : [];
  } catch {
    return []; // no storage, or a value that is not ours
  }
}

/** Whether a bookmarked question has calculator work waiting (the Mistake Log's button). */
export function hasSavedCalculator(questionId: string): boolean {
  return read().some(([id]) => id === questionId);
}

/** A bookmark taken off: its calculator goes with it. */
export function forgetSavedCalculator(questionId: string): void {
  const pairs = read();
  const rest = pairs.filter(([id]) => id !== questionId);
  if (rest.length === pairs.length) return;
  try {
    localStorage.setItem(SAVED_CALCULATORS_KEY, JSON.stringify(rest));
  } catch {
    // storage is off: nothing was kept either
  }
}
