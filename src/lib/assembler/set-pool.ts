/*
 * The frozen question pool of a practice set, and the pool of an endless run. Pure; split out of runs.ts.
 */

/** How many questions a practice set may draw its questions from. */
export const SET_POOL_LIMIT = 42;

export interface PoolItem {
  id: string;
  family: string;
  difficulty: number;
}

/** Up to `limit` questions, taken in turns through the difficulty levels, each level's in the order given. */
function spread(items: readonly PoolItem[], limit: number): string[] {
  const byDifficulty = new Map<number, string[]>();
  for (const item of items)
    byDifficulty.set(item.difficulty, [...(byDifficulty.get(item.difficulty) ?? []), item.id]);
  const pool: string[] = [];
  for (let round = 0; pool.length < limit; round++) {
    let added = false;
    for (const ids of byDifficulty.values())
      if (ids[round] && pool.length < limit) {
        pool.push(ids[round]);
        added = true;
      }
    if (!added) break;
  }
  return pool;
}

/** The first question of each family, in the order given. */
function oneOfEachFamily(sorted: readonly PoolItem[]): PoolItem[] {
  const used = new Set<string>();
  return sorted.filter((i) => !used.has(i.family) && !!used.add(i.family));
}

/**
 * A practice set's pool: never-answered questions first, spread over the difficulty levels. An answered
 * one is there only when those do not fill it, the longest ago first. `most`: the set's own ceiling (an
 * easier set, mastery.ts `aimed`), and a question above it comes after every other.
 */
export function practiceSetPool(
  items: readonly PoolItem[],
  answered: ReadonlyMap<string, string>,
  most = Infinity
): string[] {
  const above = (i: PoolItem) => (i.difficulty > most ? 1 : 0);
  const at = (i: PoolItem) => Date.parse(answered.get(i.id) ?? "") || 0;
  const kept = oneOfEachFamily(
    [...items].sort(
      (a, b) =>
        above(a) - above(b) ||
        (answered.has(a.id) ? 1 : 0) - (answered.has(b.id) ? 1 : 0) ||
        at(a) - at(b) ||
        a.id.localeCompare(b.id)
    )
  );
  return [0, 1]
    .flatMap((side) => {
      const these = kept.filter((i) => above(i) === side);
      const fresh = these.filter((i) => !answered.has(i.id));
      const seen = these.filter((i) => answered.has(i.id));
      return [...spread(fresh, SET_POOL_LIMIT), ...seen.map((i) => i.id)];
    })
    .slice(0, SET_POOL_LIMIT);
}

/** An endless run's pool: the whole climb of difficulty, never-answered questions first at each level. */
export function endlessPool(
  items: readonly PoolItem[],
  answered: { has(id: string): boolean },
  limit: number
): string[] {
  const sorted = [...items].sort(
    (a, b) =>
      (answered.has(a.id) ? 1 : 0) - (answered.has(b.id) ? 1 : 0) || a.id.localeCompare(b.id)
  );
  return spread(oneOfEachFamily(sorted), limit);
}
