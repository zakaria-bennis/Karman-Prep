/*
 * The slider of an explanation's calculator (founder, 2026-12-23: for "the greatest integer that gives two
 * solutions", a slider with its step set to 1 goes through the integers one at a time). Pure.
 */
type Line = {
  line?: string | null;
  slider?: { min: number; max: number; step: number };
  slide?: number;
};

/** The letter a slider line sets and where it starts, or null when the line is no slider. */
export function sliderAt(
  lines: readonly Line[],
  i: number
): { name: string; from: number; step: number } | null {
  const { line, slider } = lines[i] ?? {};
  const set = /^([a-zA-Z](?:_\{?\w+\}?)?)=(-?\d+(?:\.\d+)?)$/.exec((line ?? "").replace(/\s/g, ""));
  if (!slider || !set) return null;
  const from = Number(set[2]);
  return from >= slider.min && from <= slider.max
    ? { name: set[1], from, step: slider.step }
    : null;
}

const MOST = 100;

/** How long the slider rests before each of its steps: like a hand, it is dragged most of the way and then
 *  goes one step at a time to where it stops. */
export function slideWaits(count: number): number[] {
  const slow = 650;
  const dragged = Math.max(0, count - 3);
  return Array.from({ length: count }, (_, k) =>
    k < dragged ? Math.min(slow, Math.round(3500 / dragged)) : slow
  );
}

/** Every value line `i` moves the last slider through, ending where it is sent; empty when it moves none,
 *  or when its steps never land there. `row` is the line that holds the slider. */
export function slideFrom(lines: readonly Line[], i: number): { row: number; latex: string }[] {
  const to = lines[i]?.slide;
  if (to === undefined) return [];
  let row = i - 1;
  while (row >= 0 && !sliderAt(lines, row)) row--;
  const s = sliderAt(lines, row);
  if (!s) return [];
  const { min, max } = lines[row].slider!;
  // a second move starts where the one before it ended
  const from = lines.slice(row + 1, i).findLast((l) => l.slide !== undefined)?.slide ?? s.from;
  const count = Math.abs(to - from) / s.step;
  if (to < min || to > max || !count || count > MOST || Math.abs(count - Math.round(count)) > 1e-9)
    return [];
  const sign = Math.sign(to - from);
  return Array.from({ length: Math.round(count) }, (_, k) => ({
    row,
    latex: `${s.name}=${Number((from + sign * s.step * (k + 1)).toFixed(6))}`,
  }));
}
