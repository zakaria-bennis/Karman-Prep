// What a Rewards box gives next (founder, 2026-11-16: a box holds only things to wear, one of each
// of the 100 before any repeats; 2026-12-26: the order is random, and each student has their own).
// Each student's order is a shuffle of all the things, made from a number worked out from their id
// (boxSeedOf). The page and the server both call nextPrize with that number: the page shows the
// prize at once, the server decides it, so a box can never be made to give a thing of the
// student's choosing.
// Pure: no React, no drawings (accessories.tsx stays out of the server bundle).

/** How many things to wear there are (ACCESSORIES in accessories.tsx; a test keeps them equal). */
export const ACCESSORY_COUNT = 100;

/** The number a student's box order is made from: always the same for the same id, and different
 *  from one student to the next (an FNV-1a hash of the id). */
export function boxSeedOf(studentId: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < studentId.length; i++) {
    h ^= studentId.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Chance that can be played again: the same seed gives the same numbers from 0 up to 1, in the
 *  same order (mulberry32). */
function chanceFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every thing's id once, shuffled by the seed: the order one student's boxes give them in. */
export function boxOrder(seed: number, count = ACCESSORY_COUNT): string[] {
  const chance = chanceFrom(seed);
  const ids = Array.from({ length: count }, (_, i) => String(i));
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(chance() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

/** The id of the next thing a box gives: the first in the student's own order that they have not
 *  won, so never a repeat. Null when every one is won. */
export function nextPrize(
  owned: readonly string[],
  seed: number,
  count = ACCESSORY_COUNT
): string | null {
  const have = new Set(owned);
  return boxOrder(seed, count).find((id) => !have.has(id)) ?? null;
}
