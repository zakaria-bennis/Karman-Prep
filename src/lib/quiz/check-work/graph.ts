// What a student could read off the graphs they drew: where each crosses the axes, its lowest or highest
// point, and where two meet. When their answer is one of these and the right answer is another, that is
// what went wrong.
import "server-only";
import { readLine } from "./line";
import { zeros } from "./solve";

type Feature = { name: string; value: number };

const near = (a: number, b: number) =>
  Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/** A row that draws y against x, as a function. */
export function curveOf(row: string): ((x: number) => number) | null {
  const right = row.replace(/^\s*(?:y|[a-z]\s*(?:\\left)?\(\s*x\s*(?:\\right)?\))\s*=/, "");
  if (/[=<>~]|\\le|\\ge/.test(right)) return null;
  const line = readLine(right);
  if (!line?.value || line.letters.join() !== "x") return null;
  const f = line.value;
  return (x) => f({ x });
}

export function featuresOf(rows: string[]): Feature[] {
  const curves = [...new Set(rows)].flatMap((r) => curveOf(r) ?? []).slice(0, 4);
  const out: Feature[] = [];
  for (const f of curves) {
    const at0 = f(0);
    if (Number.isFinite(at0)) out.push({ name: "the y-intercept", value: at0 });
    const z = zeros(f);
    if (Array.isArray(z))
      for (const x of z.slice(0, 6)) out.push({ name: "an x-intercept", value: x });
    // a parabola: the second difference is the same everywhere
    const [a, b, c, d] = [f(-1), f(0), f(1), f(2)];
    const bend = a - 2 * b + c;
    if (Math.abs(bend) > 1e-9 && near(b - 2 * c + d, bend) && near(f(7) - 2 * f(8) + f(9), bend)) {
      const x = (a - c) / (2 * bend);
      out.push({ name: "the x-coordinate of the vertex", value: x });
      out.push({ name: "the y-coordinate of the vertex", value: f(x) });
    }
  }
  curves.forEach((f, i) =>
    curves.slice(i + 1).forEach((g) => {
      const z = zeros((x) => f(x) - g(x));
      if (!Array.isArray(z)) return;
      for (const x of z.slice(0, 6)) {
        out.push({ name: "the x-coordinate where the graphs meet", value: x });
        out.push({ name: "the y-coordinate where the graphs meet", value: f(x) });
      }
    })
  );
  return out;
}

const numberOf = (answer: string): number | null => {
  const v = readLine(answer.replace(/^\$|\$$|^\\\(|\\\)$/g, ""));
  const n = v?.value && !v.letters.length ? v.value({}) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** What the student read, and what the question asks for; null unless both are certain and different. */
export function readWrongPoint(
  rows: string[],
  picked: string,
  correct: string
): { read: string; asked: string } | null {
  const [p, c] = [numberOf(picked), numberOf(correct)];
  if (p === null || c === null || near(p, c)) return null;
  const all = featuresOf(rows);
  const names = (n: number) => [...new Set(all.filter((f) => near(f.value, n)).map((f) => f.name))];
  const [read, asked] = [names(p), names(c)];
  // one name each, or it could be read two ways
  return read.length === 1 && asked.length === 1 && read[0] !== asked[0]
    ? { read: read[0], asked: asked[0] }
    : null;
}
