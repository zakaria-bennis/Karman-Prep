// The numbers a moving picture reads out, written the way a student writes them. Pure.

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/** 1.5 to "1.5", 2.0000001 to "2", with a real minus sign inside math. */
export const num = (n: number, places = 2) => String(Number(n.toFixed(places)) + 0);

/** p/q in lowest terms, as TeX: "2", "-\\frac{1}{2}". */
export function frac(p: number, q: number): string {
  if (q === 0) return "";
  const g = gcd(p, q) || 1;
  const [a, b] = [Math.abs(p) / g, Math.abs(q) / g];
  const minus = p !== 0 && p < 0 !== q < 0 ? "-" : "";
  return b === 1 ? `${minus}${a}` : `${minus}\\frac{${a}}{${b}}`;
}

/** The slope in front of x: "", "-", "2", "\\frac{1}{2}". */
const front = (rise: number, run: number) => {
  const f = frac(rise, run);
  return f === "1" ? "" : f === "-1" ? "-" : f;
};

const plus = (n: number) => (n === 0 ? "" : n > 0 ? ` + ${num(n)}` : ` - ${num(-n)}`);

/** y = mx + b, with the slope as rise over run. */
export function lineOf(rise: number, run: number, b: number): string {
  if (rise === 0) return `y = ${num(b)}`;
  return `y = ${front(rise, run)}x${plus(b)}`;
}

const shifted = (letter: string, n: number) =>
  n === 0 ? letter : `(${letter} ${n > 0 ? "-" : "+"} ${num(Math.abs(n))})`;

/** y = a(x - h)^2 + k */
export function parabolaOf(a: number, h: number, k: number): string {
  const f = a === 1 ? "" : a === -1 ? "-" : num(a);
  return `y = ${f}${shifted("x", h)}^2${plus(k)}`;
}

/** (x - h)^2 + (y - k)^2 = r^2 */
export const circleOf = (h: number, k: number, r: number) =>
  `${shifted("x", h)}^2 + ${shifted("y", k)}^2 = ${num(r * r)}`;

/** An angle in degrees as a multiple of pi. */
export function radiansOf(deg: number): string {
  const f = frac(deg, 180);
  const m = f.match(/^\\frac\{(\d+)\}\{(\d+)\}$/);
  if (m) return `\\frac{${m[1] === "1" ? "" : m[1]}\\pi}{${m[2]}}`;
  return f === "1" ? "\\pi" : f === "0" ? "0" : `${f}\\pi`;
}

export const meanOf = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export function medianOf(v: readonly number[]): number {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
