/**
 * Where the walk's calculator looks (CalculatorWalk.tsx). A line may say so itself (`view`). Where none
 * does and a later line reads off a point the graph would not show ("the lines cross at (80, 90)"), the
 * graph opens on that point with both axes in sight. Pure.
 */
export type Sight = { left: number; right: number; bottom: number; top: number };

type Line = { why: string; view?: Sight | null };

/** What the graph shows at first: ten each way across, three up and down (it is wide and low). */
const OPENS_AT: Sight = { left: -10, right: 10, bottom: -3, top: 3 };

const POINT = /\(\s*([-\u2212]?\d+(?:\.\d+)?)\s*,\s*([-\u2212]?\d+(?:\.\d+)?)\s*\)/g;
const num = (t: string) => Number(t.replace("\u2212", "-"));

/** The points the lines name. */
export const pointsIn = (lines: readonly Line[]): [number, number][] =>
  lines.flatMap((l) =>
    [...l.why.matchAll(POINT)].map((m): [number, number] => [num(m[1]), num(m[2])])
  );

/** One axis: a little past zero on one side, well past the furthest value on the other, so the point is
 *  near the middle and clear of the graph's own buttons. */
function reach(values: readonly number[], least: number): [number, number] {
  const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
  const span = Math.max(least, high - low);
  return [low - span * (low < 0 ? 0.6 : 0.2), high + span * (high > 0 ? 0.6 : 0.2)];
}

/** What the graph shows once `typed` lines are in, or null to leave it as it opened. */
export function sightAt(lines: readonly Line[], typed: number): Sight | null {
  if (!typed) return null;
  const said = lines.slice(0, typed).findLast((l) => l.view)?.view;
  if (said) return said;
  const points = pointsIn(lines);
  const hidden = points.some(
    ([x, y]) => x < OPENS_AT.left || x > OPENS_AT.right || y < OPENS_AT.bottom || y > OPENS_AT.top
  );
  if (!hidden) return null;
  const [left, right] = reach(
    points.map(([x]) => x),
    10
  );
  const [bottom, top] = reach(
    points.map(([, y]) => y),
    6
  );
  return { left, right, bottom, top };
}
