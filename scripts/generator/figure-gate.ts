/*
 * The FIGURE gate in code (orchestrator, 2026-12-02): checks a generated question's figure_spec
 * against its text and against its real source's spec, before any grader reads it. A variant's figure
 * is the source's figure with its numbers and labels changed to match the new question, so it must:
 * - validate with the engine's own parser and checks (src/lib/figures/engine);
 * - keep the source's type, its kinds of parts and marks, and its notToScale;
 * - show only numbers the text states, except as many figure-only numbers as the source's figure had;
 * - be possible: a marked or labeled angle is drawn near its value (within 3 degrees when drawn to
 *   scale, 30 when not), a point "on" a segment or line lies on it, three labeled angles of one
 *   triangle sum to 180, three labeled sides satisfy the triangle inequality;
 * - change the way a new question's figure would: not the source's coordinates with new labels, not a
 *   mirror or rotation of the source with the same numbers;
 * - for scatter: the same number of points, not the source's points shifted by a constant.
 * Pure functions; the CLI is figure-gate-cli.ts. No question text is printed.
 */
import { checkSpecs } from "@/lib/figures/engine/checks";
import { parseFigureSpec } from "@/lib/figures/engine/spec";

type Part = { id?: string; kind?: string; x?: number; y?: number; [k: string]: unknown };
type Spec = {
  type?: string;
  parts?: Part[];
  marks?: { kind?: string }[];
  labels?: { on?: string; text?: string }[];
  notToScale?: boolean;
};

const NUM = /-?\d+(?:\.\d+)?/g;
/** Numbers written in a string, as strings ("72", "3.5"); LaTeX \frac{a}{b} counts a and b. */
export const numbersIn = (s: string): string[] =>
  (s.match(NUM) ?? []).map((n) => String(Number(n)));

const pts = (s: Spec) => {
  const m = new Map<string, { x: number; y: number }>();
  for (const p of s.parts ?? [])
    if (p.kind === "point" && p.id && typeof p.x === "number" && typeof p.y === "number")
      m.set(p.id, { x: p.x, y: p.y });
  return m;
};
const kinds = (list: { kind?: string }[] | undefined) =>
  (list ?? [])
    .map((x) => x.kind ?? "?")
    .sort()
    .join(",");
const labelNums = (s: Spec) => (s.labels ?? []).flatMap((l) => numbersIn(l.text ?? ""));

function angleAt(
  v: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number }
) {
  const a1 = Math.atan2(a.y - v.y, a.x - v.x);
  const a2 = Math.atan2(b.y - v.y, b.x - v.x);
  let d = Math.abs(a1 - a2) * (180 / Math.PI);
  if (d > 180) d = 360 - d;
  return d;
}

function distToSegment(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
  infinite: boolean
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  if (!infinite) t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Point sets equal (within tol) after a transform, matched by point id. */
function sameUnder(
  a: Map<string, { x: number; y: number }>,
  b: Map<string, { x: number; y: number }>,
  f: (p: { x: number; y: number }) => { x: number; y: number },
  tol = 2
) {
  if (a.size < 2 || a.size !== b.size) return false;
  for (const [id, p] of a) {
    const q = b.get(id);
    if (!q) return false;
    const t = f(p);
    if (Math.hypot(t.x - q.x, t.y - q.y) > tol) return false;
  }
  return true;
}

/** Is `v` the source `s` with the same coordinates, or mirrored or rotated about the source's centre? */
function copiedGeometry(
  s: Map<string, { x: number; y: number }>,
  v: Map<string, { x: number; y: number }>
) {
  const xs = [...s.values()].map((p) => p.x);
  const ys = [...s.values()].map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const ts: [string, (p: { x: number; y: number }) => { x: number; y: number }][] = [
    ["same coordinates", (p) => p],
    ["mirror left-right", (p) => ({ x: 2 * cx - p.x, y: p.y })],
    ["mirror top-bottom", (p) => ({ x: p.x, y: 2 * cy - p.y })],
    ["rotated 180", (p) => ({ x: 2 * cx - p.x, y: 2 * cy - p.y })],
    ["rotated 90", (p) => ({ x: cx - (p.y - cy), y: cy + (p.x - cx) })],
    ["rotated 270", (p) => ({ x: cx + (p.y - cy), y: cy - (p.x - cx) })],
  ];
  return ts.filter(([, f]) => sameUnder(s, v, f)).map(([n]) => n);
}

export type GateInput = { text: string; spec: unknown; sourceText: string; sourceSpec: unknown };

/** Problems with a varied figure; empty when it passes. */
export function figureGate(g: GateInput): string[] {
  const why: string[] = [];
  const parsed = parseFigureSpec(g.spec);
  if (!parsed.ok) return [`does not parse: ${JSON.stringify(parsed).slice(0, 160)}`];
  const issues = (checkSpecs([parsed.spec] as never, []) as { code?: string }[]).filter(
    (i) => i.code !== "missing_label"
  );
  if (issues.length) why.push(`engine checks: ${issues.map((i) => i.code).join(", ")}`);
  const v = g.spec as Spec;
  const s = g.sourceSpec as Spec;
  if (v.type !== s.type) why.push(`type ${v.type} is not the source's ${s.type}`);
  if (kinds(v.parts) !== kinds(s.parts)) why.push("its parts differ in kind from the source's");
  if (kinds(v.marks) !== kinds(s.marks)) why.push("its marks differ in kind from the source's");
  if (Boolean(v.notToScale) !== Boolean(s.notToScale))
    why.push(`notToScale ${Boolean(v.notToScale)} is not the source's`);

  // numbers: the figure shows only what the text states, plus as many figure-only numbers as the source
  const textNums = new Set(numbersIn(g.text));
  const srcText = new Set(numbersIn(g.sourceText));
  const srcOnly = labelNums(s).filter((n) => !srcText.has(n)).length;
  const ourOnly = labelNums(v).filter((n) => !textNums.has(n));
  if (ourOnly.length > srcOnly)
    why.push(`figure shows ${ourOnly.length} numbers the text does not (source: ${srcOnly})`);

  const P = pts(v);
  const byId = new Map((v.parts ?? []).filter((p) => p.id).map((p) => [p.id!, p]));
  const labelOf = new Map((v.labels ?? []).filter((l) => l.on).map((l) => [l.on!, l.text ?? ""]));

  // possibility: a labeled angle is drawn near its value; when not to scale, as near as the source
  // draws its own same angle (some reals draw an angle 40 degrees off), plus 10
  const angleOff = (sp: Spec, pm: Map<string, { x: number; y: number }>, id: string) => {
    const p = (sp.parts ?? []).find((x) => x.id === id && x.kind === "angle");
    const lab = (sp.labels ?? []).find((l) => l.on === id)?.text ?? "";
    const val = numbersIn(lab).map(Number)[0];
    const vx = p && pm.get(String(p.vertex));
    const a = p && pm.get(String(p.from));
    const b = p && pm.get(String(p.to));
    if (!vx || !a || !b || !Number.isFinite(val) || !/°|\\circ|deg/.test(lab)) return null;
    const drawn = angleAt(vx, a, b);
    return { val, drawn, off: Math.min(Math.abs(drawn - val), Math.abs(360 - drawn - val)) };
  };
  const SP = pts(s);
  for (const p of v.parts ?? []) {
    if (p.kind === "angle") {
      const o = angleOff(v, P, String(p.id));
      const so = angleOff(s, SP, String(p.id));
      const tol = v.notToScale ? Math.max(30, (so?.off ?? 0) + 10) : 3;
      if (o && o.off > tol)
        why.push(`angle ${p.id} labeled ${o.val} is drawn at ${o.drawn.toFixed(0)}`);
    }
    if (p.kind === "point" && Array.isArray(p.on)) {
      for (const lineId of p.on as string[]) {
        const ln = byId.get(lineId);
        const a = ln && P.get(String(ln.from));
        const b = ln && P.get(String(ln.to));
        const q = P.get(String(p.id));
        if (a && b && q && distToSegment(q, a, b, ln!.kind === "line") > 2)
          why.push(`point ${p.id} is not on ${lineId}`);
      }
    }
  }
  for (const poly of v.parts ?? []) {
    if (poly.kind !== "polygon" || !Array.isArray(poly.points) || poly.points.length !== 3)
      continue;
    const ids = poly.points as string[];
    const angs = (v.parts ?? [])
      .filter((p) => p.kind === "angle" && ids.includes(String(p.vertex)))
      .map((p) => numbersIn(labelOf.get(String(p.id)) ?? "").map(Number)[0])
      .filter(Number.isFinite);
    if (angs.length === 3 && Math.abs(angs.reduce((x, y) => x + y, 0) - 180) > 0.01)
      why.push(`triangle ${poly.id} angles sum to ${angs.reduce((x, y) => x + y, 0)}`);
  }

  // copied geometry
  const S = pts(s);
  const same = labelNums(v).sort().join() === labelNums(s).sort().join();
  for (const how of copiedGeometry(S, P))
    if (how === "same coordinates") why.push("keeps the source's exact coordinates");
    else if (same) why.push(`is the source ${how} with the same numbers`);

  // scatter: the series' points regenerated, same count, never the source's shifted by a constant
  if (v.type === "scatter") {
    const vals = (sp: Spec) =>
      (sp.parts ?? [])
        .filter((p) => p.kind === "series")
        .flatMap((p) => (p.values as [number, number][] | undefined) ?? []);
    const a = vals(s);
    const b = vals(v);
    if (a.length !== b.length) why.push(`${b.length} points, the source has ${a.length}`);
    else if (a.length > 1) {
      const dx = b[0][0] - a[0][0];
      const dy = b[0][1] - a[0][1];
      const shifted = a.every(
        (p, i) => Math.abs(b[i][0] - p[0] - dx) < 1e-6 && Math.abs(b[i][1] - p[1] - dy) < 1e-6
      );
      if (shifted) why.push("its points are the source's shifted by a constant");
    }
  }
  return why;
}
