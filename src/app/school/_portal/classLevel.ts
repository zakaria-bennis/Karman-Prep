// One level for a whole class on a skill: the level most of its students are at. A tie goes to the
// lower level, so the picture never says more than the class has shown. Pure.
export function classLevel(counts: readonly number[]): 0 | 1 | 2 | 3 {
  let best: 0 | 1 | 2 | 3 = 0;
  for (const level of [1, 2, 3] as const)
    if ((counts[level] ?? 0) > (counts[best] ?? 0)) best = level;
  return best;
}
