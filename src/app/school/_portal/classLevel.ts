// One level for a whole class on a skill: the level most of its students are at. A tie goes to the
// lower level, so the picture never says more than the class has shown. Pure.
import type { Level72 } from "@/lib/play/types";

export function classLevel(counts: readonly number[]): Level72 {
  let best: Level72 = 0;
  for (const level of [1, 2, 3, 4] as const)
    if ((counts[level] ?? 0) > (counts[best] ?? 0)) best = level;
  return best;
}
