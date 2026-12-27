// What makes a line true. One letter: every number that works. Several letters, straight-line equations
// only: each equation as a row of numbers, so a new one can be told from the ones before it.
import type { Line, Link } from "./line";

export type Roots = "all" | number[];
const RANGE = 400;

const near = (a: number, b: number, slack: number) =>
  Math.abs(a - b) <= Math.max(slack * 1.01, 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)));
export const among = (n: number, all: number[], slack: number) =>
  all.some((m) => near(n, m, slack));

function bisect(f: (x: number) => number, a: number, b: number): number {
  let [lo, hi, at] = [a, b, f(a)];
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const v = f(mid);
    if (v === 0) return mid;
    if (v < 0 === at < 0) [lo, at] = [mid, v];
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Every x with f(x) = 0, or null when that cannot be told for sure. */
export function zeros(f: (x: number) => number): Roots | null {
  const v = [0, 1, 2, 3, -1.5, 7.3, 41.7, -157.3].map((x) => [x, f(x)] as const);
  if (v.every(([, y]) => Number.isFinite(y))) {
    const [c, f1, f2] = [v[0][1], v[1][1], v[2][1]];
    const a = (f2 - 2 * f1 + c) / 2;
    const b = f1 - c - a;
    const size = Math.max(...v.map(([, y]) => Math.abs(y)), 1);
    if (v.every(([x, y]) => Math.abs(a * x * x + b * x + c - y) < 1e-9 * size)) {
      const tiny = 1e-10 * size;
      if (Math.abs(a) > tiny) {
        const d = b * b - 4 * a * c;
        if (d < -1e-9 * size) return [];
        const r = Math.sqrt(Math.max(d, 0));
        return [(-b - r) / (2 * a), (-b + r) / (2 * a)];
      }
      if (Math.abs(b) > tiny) return [-c / b];
      return Math.abs(c) < 1e-9 ? "all" : [];
    }
  }
  // anything else is walked along the number line for a change of sign
  const found: number[] = [];
  let [x0, y0] = [NaN, NaN];
  let flat = 0;
  for (let i = -RANGE * 4; i <= RANGE * 4; i++) {
    const x = i / 4;
    const y = f(x);
    if (Math.abs(y) < 1e-10) {
      found.push(x);
      flat++;
    } else if (y0 * y < 0 && Math.abs(y0) > 1e-10) {
      const r = bisect(f, x0, x);
      // where the line breaks apart (1/x) the sign changes with no zero
      if (Math.abs(f(r)) < 1e-6) found.push(r);
    }
    [x0, y0] = [x, y];
  }
  if (flat > 40) return "all";
  return found.length ? found : null;
}

const found = new WeakMap<Line, Map<string, Roots | null>>();
/** Every number that makes the line true, worked out once for each line. */
export function rootsOf(line: Line, letter: string): Roots | null {
  const own = found.get(line) ?? new Map<string, Roots | null>();
  found.set(line, own);
  if (!own.has(letter)) own.set(letter, rootsIn(line, letter));
  return own.get(letter)!;
}

function rootsIn(line: Line, letter: string): Roots | null {
  let kept: Roots = "all";
  for (const link of line.links) {
    if (link.sign !== "=") return null;
    const z = zeros((x) => link.gap({ [letter]: x }));
    if (z === null) return null;
    if (kept === "all") kept = z;
    else if (z !== "all") kept = kept.filter((n) => among(n, z, line.slack));
  }
  return kept;
}

/** Whether a line in several letters is true wherever a known one is, tried at a few places on it; null when
 *  the places cannot be found. */
export function trueAlong(line: Line, known: Line): "always" | "never" | null {
  if (known.links.length !== 1 || known.links[0].sign !== "=") return null;
  if (line.letters.some((l) => !known.letters.includes(l))) return null;
  const [last, ...rest] = [...known.letters].reverse();
  let [yes, no] = [0, 0];
  for (const t of [1.37, 2.9, 4.6, 7.15, 0.83]) {
    const at = Object.fromEntries(rest.map((l, i) => [l, t * (1 + i * 0.61)]));
    const z = zeros((x) => known.links[0].gap({ ...at, [last]: x }));
    if (z === null || z === "all") continue;
    for (const x of z) {
      const gaps = line.links.map((k) => Math.abs(k.gap({ ...at, [last]: x })));
      const size = Math.max(1, ...line.links.map((k) => Math.abs(k.left({ ...at, [last]: x }))));
      if (gaps.some((g) => !Number.isFinite(g))) continue;
      if (gaps.every((g) => g <= Math.max(line.slack, 1e-5 * size))) yes++;
      else no++;
    }
  }
  if (yes + no < 3) return null;
  return no === 0 ? "always" : yes === 0 ? "never" : null;
}

/** The numbers in front of each letter, then the number on the other side; null when not a straight line. */
export function rowOf(link: Link, letters: string[]): number[] | null {
  if (link.sign !== "=") return null;
  const zero = Object.fromEntries(letters.map((l) => [l, 0]));
  const c = link.gap(zero);
  const row = letters.map((l) => link.gap({ ...zero, [l]: 1 }) - c);
  for (const t of [1.7, -2.3, 13.1, -157.3]) {
    const at = Object.fromEntries(letters.map((l, i) => [l, t * (i + 1) - i]));
    const said = letters.reduce((n, l, i) => n + row[i] * at[l], c);
    if (!(Math.abs(said - link.gap(at)) < 1e-7 * Math.max(1, Math.abs(said)))) return null;
  }
  return [...row, -c];
}

/** What is left of a row once everything the known rows say has been taken from it. */
export function reduced(row: number[], known: number[][]): number[] {
  const rows: number[][] = [];
  const take = (r: number[]) => {
    let out = [...r];
    for (const k of rows) {
      const p = k.findIndex((n) => Math.abs(n) > 1e-9);
      if (Math.abs(out[p]) > 1e-12) {
        const m = out[p] / k[p];
        out = out.map((n, i) => (i === p ? 0 : n - m * k[i]));
      }
    }
    return out.map((n) => (Math.abs(n) < 1e-8 ? 0 : n));
  };
  for (const k of known) {
    const r = take(k);
    if (r.slice(0, -1).some((n) => n !== 0)) rows.push(r);
  }
  return take(row);
}
