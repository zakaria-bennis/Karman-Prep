// The profile checking itself: what it expected before each question against what happened. Pure.
import type { PlanAnswer } from "./evidence";
import { knowing, STEP, tell, type Told } from "./skill";

/** The chance of a right answer from someone who knows the skill this well, luck put back in. */
export function chanceRight(knows: number, difficulty: number, typed = false): number {
  const p = Math.min(0.98, Math.max(0.02, knows - (difficulty - 4) * STEP));
  return p * 0.93 + (1 - p) * (typed ? 0.02 : 0.23);
}

export interface Check {
  answers: number;
  /** The mean square miss: 0 is perfect, 0.25 is a coin toss. */
  brier: number;
  /** In each band of chances: what was said, and what came. */
  bands: { said: number; came: number; answers: number }[];
}

/** Every answer of a student foretold from only the days before it. `answers`: newest first. */
export function checkOf(answers: readonly PlanAnswer[]): Check {
  const old = [...answers].reverse();
  const pairs: { said: number; came: number }[] = [];
  let i = 0;
  while (i < old.length) {
    const { day } = old[i];
    const today = old.slice(i).filter((a) => a.day === day);
    const told = tell(old.slice(0, i).reverse());
    const by = Map.groupBy(told, (a) => a.skillId);
    const start = told.length >= 10 ? knowing(told.slice(0, 60), 0.55).knows : 0.55;
    if (i >= 20)
      for (const a of today)
        if (!a.blank)
          pairs.push({
            said: chanceRight(
              knowing(by.get(a.skillId) ?? ([] as Told[]), start).knows,
              a.difficulty,
              a.typed
            ),
            came: a.ok ? 1 : 0,
          });
    i += today.length;
  }
  return checkPairs(pairs);
}

export function checkPairs(pairs: readonly { said: number; came: number }[]): Check {
  const mean = (l: readonly number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  const bands = [0, 0.2, 0.4, 0.6, 0.8].flatMap((from) => {
    const inside = pairs.filter((p) => p.said >= from && p.said < from + 0.2);
    return inside.length
      ? [
          {
            said: mean(inside.map((p) => p.said)),
            came: mean(inside.map((p) => p.came)),
            answers: inside.length,
          },
        ]
      : [];
  });
  return { answers: pairs.length, brier: mean(pairs.map((p) => (p.said - p.came) ** 2)), bands };
}
