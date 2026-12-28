// What a Rewards box gives (founder, 2026-11-16: a box holds only things to wear, one of each of the
// 100 before any repeats; 2026-12-26: which one is chance, a new one every time until none is left).
// The server makes the pick (reward-actions.ts) and the page only shows what the server kept, so a
// box can never be made to give a thing of the student's choosing, and never shows a thing it did
// not give. Pure: no React, no drawings (accessories.tsx stays out of the server bundle).

/** How many things to wear there are (ACCESSORIES in accessories.tsx; a test keeps them equal). */
export const ACCESSORY_COUNT = 100;

/** The id of the thing a box gives: one not yet won, each as likely as the next. Null when every
 *  one is won. `random` gives a number from 0 up to, never reaching, 1. */
export function randomPrize(
  owned: readonly string[],
  random: () => number,
  count = ACCESSORY_COUNT
): string | null {
  const have = new Set(owned);
  const left: string[] = [];
  for (let n = 0; n < count; n++) {
    const id = String(n);
    if (!have.has(id)) left.push(id);
  }
  if (left.length === 0) return null;
  const at = Math.floor(random() * left.length);
  // a `random` that wrongly gives 1, or less than 0, still lands on a thing not yet won
  return left[Math.min(left.length - 1, Math.max(0, at))];
}
