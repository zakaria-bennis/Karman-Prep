// Checks a coordinate plane's shaded regions against their own inequalities (founder, 2026-12-20:
// "how can I make sure that the shadings are proper?"). For every region part whose inequalities
// are all straight lines:
//   - side: every point of a grid across the frame is shaded exactly when it satisfies every
//     inequality (the shading is on the right side of each line, and reaches every edge it should);
//   - edge: every boundary part lies on the edge (= line) of one of the inequalities;
//   - dashes: when `strictMeansDashed`, an edge is dashed exactly when its inequality is strict
//     (< or >), as the SAT prints one; a question that shows "the graphs of y = …" draws solid
//     lines whatever the inequality, so the caller asks for this only for a region that
//     represents an inequality's solutions.
// A region whose inequalities are not straight lines is reported as not checked, never passed.
import type { FigureSpec } from "./spec";

type Pt = [number, number];
/** a·x + b·y + c, compared with 0. */
type Affine = { a: number; b: number; c: number };
type Relation = { f: Affine; op: "<" | "<=" | ">" | ">=" };

export type RegionProblem = { partId: string; problem: string };

// ---- a small reader for linear LaTeX: numbers, x, y, + − · /, brackets, \frac, implied products

function tokens(src: string): string[] {
  const s = src
    .replace(/−|–/g, "-")
    .replace(/\\left|\\right|\\,|\\!|\\;|\\ /g, "")
    .replace(/\\cdot|\\times/g, "*")
    .replace(/\\[dt]?frac\s*\{/g, "F{");
  const out: string[] = [];
  for (let i = 0; i < s.length; ) {
    const ch = s[i];
    if (/\s/.test(ch)) i++;
    else if (/[\d.]/.test(ch)) {
      let j = i;
      while (
        j < s.length &&
        /[\d.,]/.test(s[j]) &&
        !(s[j] === "," && !/\d{3}/.test(s.slice(j + 1, j + 4)))
      )
        j++;
      out.push(s.slice(i, j).replace(/,/g, ""));
      i = j;
    } else if ("xyF+-*/(){}".includes(ch)) {
      out.push(ch);
      i++;
    } else throw new Error(`cannot read "${ch}" in ${src}`);
  }
  return out;
}

/** Linear expression → affine; throws on anything not linear in x and y. */
export function readLinear(src: string): Affine {
  const t = tokens(src);
  let i = 0;
  const mul = (p: Affine, q: Affine): Affine => {
    const pConst = p.a === 0 && p.b === 0;
    const qConst = q.a === 0 && q.b === 0;
    if (!pConst && !qConst) throw new Error(`not linear: ${src}`);
    const k = pConst ? p.c : q.c;
    const v = pConst ? q : p;
    return { a: v.a * k, b: v.b * k, c: v.c * k };
  };
  const div = (p: Affine, q: Affine): Affine => {
    if (q.a !== 0 || q.b !== 0 || q.c === 0) throw new Error(`not linear: ${src}`);
    return { a: p.a / q.c, b: p.b / q.c, c: p.c / q.c };
  };
  const add = (p: Affine, q: Affine, s = 1): Affine => ({
    a: p.a + s * q.a,
    b: p.b + s * q.b,
    c: p.c + s * q.c,
  });
  const atom = (): Affine => {
    const k = t[i++];
    if (k === undefined) throw new Error(`ends early: ${src}`);
    if (k === "x") return { a: 1, b: 0, c: 0 };
    if (k === "y") return { a: 0, b: 1, c: 0 };
    if (k === "-") return mul({ a: 0, b: 0, c: -1 }, atom());
    if (k === "+") return atom();
    if (k === "(" || k === "{") {
      const v = sum();
      i++; // the closing bracket
      return v;
    }
    if (k === "F") {
      i++; // {
      const top = sum();
      i++; // }
      i++; // {
      const bottom = sum();
      i++; // }
      return div(top, bottom);
    }
    const n = Number(k);
    if (Number.isNaN(n)) throw new Error(`cannot read "${k}" in ${src}`);
    return { a: 0, b: 0, c: n };
  };
  const product = (): Affine => {
    let v = atom();
    for (;;) {
      const k = t[i];
      if (k === "*") {
        i++;
        v = mul(v, atom());
      } else if (k === "/") {
        i++;
        v = div(v, atom());
      } else if (k === "x" || k === "y" || k === "(" || k === "F" || k === "{") v = mul(v, atom());
      else return v;
    }
  };
  function sum(): Affine {
    let v = product();
    for (;;) {
      const k = t[i];
      if (k === "+") {
        i++;
        v = add(v, product());
      } else if (k === "-") {
        i++;
        v = add(v, product(), -1);
      } else return v;
    }
  }
  const v = sum();
  if (i < t.length) throw new Error(`cannot read past "${t[i]}" in ${src}`);
  return { a: v.a + 0, b: v.b + 0, c: v.c + 0 }; // no −0
}

const OPS: [RegExp, Relation["op"]][] = [
  [/\\le(?:q|qslant)?\b|≤/, "<="],
  [/\\ge(?:q|qslant)?\b|≥/, ">="],
  [/</, "<"],
  [/>/, ">"],
];

/** One inequality, or a chain such as -1 < y \le 3, as relations f(x, y) op 0. */
export function readRelations(latex: string): Relation[] {
  const out: Relation[] = [];
  for (const raw of latex.split(/[;,](?![^{]*\})|\\\\|\\text\{\s*and\s*\}/)) {
    let rest = raw.trim();
    if (!rest) continue;
    const sides: string[] = [];
    const ops: Relation["op"][] = [];
    for (;;) {
      let hit: { at: number; len: number; op: Relation["op"] } | null = null;
      for (const [re, op] of OPS) {
        const m = re.exec(rest);
        if (m && (!hit || m.index < hit.at)) hit = { at: m.index, len: m[0].length, op };
      }
      if (!hit) break;
      sides.push(rest.slice(0, hit.at));
      ops.push(hit.op);
      rest = rest.slice(hit.at + hit.len);
    }
    sides.push(rest);
    if (!ops.length) throw new Error(`no inequality in ${raw}`);
    for (let k = 0; k < ops.length; k++) {
      const l = readLinear(sides[k]);
      const r = readLinear(sides[k + 1]);
      out.push({ f: { a: l.a - r.a, b: l.b - r.b, c: l.c - r.c }, op: ops[k] });
    }
  }
  return out;
}

const value = (f: Affine, [x, y]: Pt) => f.a * x + f.b * y + f.c;
const holds = (r: Relation, p: Pt) => {
  const v = value(r.f, p);
  return r.op === "<" || r.op === "<=" ? v <= 0 : v >= 0;
};
const strict = (r: Relation) => r.op === "<" || r.op === ">";

function inRings(rings: Pt[][], [x, y]: Pt): boolean {
  let inside = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  return inside;
}

/** Where a boundary part lies: two of its points (a line's or segment's ends, a function's samples). */
function boundaryPoints(spec: FigureSpec, id: string): Pt[] | null {
  const part = spec.parts.find((p) => p.id === id);
  if (!part) return null;
  const point = (pid: string): Pt | null => {
    const p = spec.parts.find((q) => q.id === pid);
    return p && p.kind === "point" ? [p.x, p.y] : null;
  };
  if (part.kind === "line" || part.kind === "segment" || part.kind === "ray") {
    const a = point(part.from);
    const b = point(part.to);
    return a && b ? [a, b] : null;
  }
  if (part.kind === "function" && part.samples?.length) {
    const run = part.samples.flat();
    return run.length >= 2 ? [run[0], run[Math.floor(run.length / 2)], run[run.length - 1]] : null;
  }
  return null;
}

/** The problems with a plane's shaded regions; none when every region checks out. */
export function checkRegions(spec: FigureSpec, strictMeansDashed: boolean): RegionProblem[] {
  if (spec.type !== "plane") return [];
  const problems: RegionProblem[] = [];
  const dashed = new Set(
    (spec.marks ?? []).filter((m) => m.kind === "hidden_dashed").flatMap((m) => m.on)
  );
  const {
    x: [x0, x1],
    y: [y0, y1],
  } = spec.frame ?? { x: [-10, 10], y: [-10, 10] }; // the plane's own default frame
  for (const part of spec.parts) {
    if (part.kind !== "region") continue;
    const say = (problem: string) => problems.push({ partId: part.id, problem });
    let relations: Relation[];
    try {
      relations = readRelations(part.latex);
    } catch (error) {
      say(`not checked: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }
    const rings = part.samples ?? [];
    if (!rings.length) {
      say("draws no shading");
      continue;
    }
    // side: a 41 × 41 grid, skipping points within a hair of any edge
    const span = Math.max(x1 - x0, y1 - y0);
    let wrong = 0;
    for (let i = 1; i < 41; i++)
      for (let j = 1; j < 41; j++) {
        const p: Pt = [x0 + ((x1 - x0) * i) / 41, y0 + ((y1 - y0) * j) / 41];
        const near = relations.some(
          (r) => Math.abs(value(r.f, p)) / Math.hypot(r.f.a, r.f.b || 1e-9) < span * 0.004
        );
        if (near) continue;
        if (relations.every((r) => holds(r, p)) !== inRings(rings, p)) wrong++;
      }
    if (wrong)
      say(`shading is on the wrong side or misses part of the region (${wrong} test points)`);
    // edges and dashes
    for (const id of part.boundary ?? []) {
      const pts = boundaryPoints(spec, id);
      if (!pts) {
        say(`boundary "${id}" cannot be located`);
        continue;
      }
      const on = relations.find((r) =>
        pts.every((p) => Math.abs(value(r.f, p)) / Math.hypot(r.f.a, r.f.b) < span * 0.002)
      );
      if (!on) {
        say(`boundary "${id}" is not the edge of any of its inequalities`);
        continue;
      }
      if (strictMeansDashed && strict(on) !== dashed.has(id))
        say(
          strict(on)
            ? `boundary "${id}" is solid, but its inequality is strict (< or >): it should be dashed`
            : `boundary "${id}" is dashed, but its inequality allows equality: it should be solid`
        );
    }
  }
  return problems;
}
