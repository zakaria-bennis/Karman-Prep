// Works out whether a line of math in a lesson's step is true, for steps.test.ts. Tests only.
import { evaluate } from "mathjs";
import { toMathjs } from "./value";

type At = Record<string, number>;
const NAMES = new Set(["sqrt", "nthRoot", "pi", "sin", "cos", "tan"]);
const RELATION = /(\\le(?![a-z])|\\ge(?![a-z])|\\ne(?![a-z])|\\approx|=|<|>)/;

/** The lines of math in a text. Pieces with only space between them are one line. */
export function linesOf(text: string): string[] {
  const out: string[] = [];
  let end = -1;
  for (const m of text.matchAll(/\$([^$]+)\$/g)) {
    if (end >= 0 && !text.slice(end, m.index).trim()) out[out.length - 1] += ` ${m[1]}`;
    else out.push(m[1]);
    end = m.index + m[0].length;
  }
  return out;
}

/** What an expression comes to with these values, or null when it is not one. */
export function amount(tex: string, at: At): number | null {
  if (!tex.trim() || /\\pm|\\theta/.test(tex)) return null;
  const code = toMathjs(tex.replaceAll("{,}", "")).replace(/[a-zA-Z]+/g, (w) =>
    NAMES.has(w) ? w : w.split("").join("*")
  );
  try {
    const v: unknown = evaluate(code, { ...at });
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

const near = (a: number, b: number, by = 1e-6) => Math.abs(a - b) <= by * Math.max(1, Math.abs(a));

/** True or false for a line with an = or a < in it, a number for a plain expression, null when it cannot
 *  be worked out. Sides that cannot be read ("f(3)") are passed over while two others can. */
export function truth(tex: string, at: At = {}): boolean | number | null {
  // degrees and radians side by side: the degrees are turned into radians
  if (tex.includes("^\\circ") && tex.includes("\\pi"))
    tex = tex.replaceAll("^\\circ", " \\cdot \\frac{\\pi}{180}");
  const bits = tex.split(RELATION);
  if (bits.length === 1) return amount(tex, at);
  let known = 0;
  let left: number | null = null;
  let sign = "=";
  for (let i = 0; i < bits.length; i += 2) {
    const v = amount(bits[i], at);
    if (i > 0) sign = bits[i - 1];
    if (v === null) continue;
    known++;
    if (left !== null) {
      const ok =
        sign === "="
          ? near(left, v)
          : sign === "\\approx"
            ? near(left, v, 0.02)
            : sign === "\\ne"
              ? !near(left, v)
              : sign === "<"
                ? left < v
                : sign === ">"
                  ? left > v
                  : sign === "\\le"
                    ? left <= v + 1e-9
                    : left >= v - 1e-9;
      if (!ok) return false;
    }
    left = v;
  }
  return known >= 2 ? true : null;
}

/** Every line of math in a text, taken together: false when one is, else true when one is. */
export function told(text: string, at: At = {}): boolean | number | null {
  const all = linesOf(text).map((t) => truth(t, at));
  if (all.includes(false)) return false;
  if (all.includes(true)) return true;
  return all.find((v) => typeof v === "number") ?? null;
}
