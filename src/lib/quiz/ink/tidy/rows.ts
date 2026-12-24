// A student's writing as letters in rows: each one read, sized with its neighbors and set on their line.
import type { InkLook } from "../types";
import { box, dist, evenly, resample, smooth, type Box, type Pt } from "./geometry";
import { FLAT, METRIC, letter } from "./hand";
import { isBar, read, type Reading } from "./read";

/** One stroke of writing. `keep`: the student took the clean-up back, so it stays as drawn. */
export type Written = { id: number; raw: Pt[]; keep?: boolean };
type Letter = Reading & { set: Written[]; st: Pt[][]; b: Box; up?: boolean };
export type Composed = {
  /** What to draw for each stroke; a letter's first stroke carries the whole letter. */
  out: Map<number, Pt[][]>;
  /** The strokes of every letter that was replaced by a neat one. */
  changed: number[][];
  /** The letter each stroke belongs to. */
  sets: number[][];
  letters: { label: string; sure: number; up: boolean }[];
  em: number;
};

const mid = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const overlap = (a: Box, b: Box) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
/** Strokes that are one letter: they cross, sit on each other, or are the two bars of "=". */
function joins(a: Pt[][], b: Pt[][], em: number): boolean {
  const A = box(a),
    B = box(b),
    o = overlap(A, B),
    least = Math.max(4, Math.min(A.w, B.w));
  const gapY = Math.max(A.y0, B.y0) - Math.min(A.y1, B.y1);
  if (Math.max(A.w, B.w) > 1.9 * em || Math.max(box([...a, ...b]).h) > 2.1 * em) return false;
  const bars = [a, b].every((s) => s.length === 1 && isBar(s[0]));
  if (bars) return o > 0.5 * least && gapY < 0.62 * em;
  return gapY < 0.1 * em && (o > 0.42 * least || (o > -2 && crosses(a, b)));
}
const crosses = (a: Pt[][], b: Pt[][]) =>
  a.some((s) => evenly(s, 4).some((p) => b.some((t) => evenly(t, 4).some((q) => dist(p, q) < 5))));

// ---- the whole board: letters, rows, and where each letter should sit ----
/** Letters already read, so a new stroke never has the whole page read again. */
const inked = new Map<string, Letter>();
/** Ink strokes [{id, raw}] as letters, each with its reading. */
export function letters(items: Written[], em: number): Letter[] {
  const at = items.map((_, i) => i),
    root = (i: number): number => (at[i] === i ? i : (at[i] = root(at[i])));
  const bx = items.map((s) => box([s.raw]));
  for (let i = 0; i < items.length; i++)
    for (let j = i + 1; j < items.length; j++) {
      if (
        j - i > 6 ||
        bx[i].x0 - bx[j].x1 > 4 ||
        bx[j].x0 - bx[i].x1 > 4 ||
        bx[i].y0 - bx[j].y1 > em ||
        bx[j].y0 - bx[i].y1 > em
      )
        continue;
      if (joins([items[i].raw], [items[j].raw], em)) at[root(j)] = root(i);
    }
  const sets = new Map<number, Written[]>();
  items.forEach((s, i) => sets.set(root(i), [...(sets.get(root(i)) ?? []), s]));
  return [...sets.values()].map((set) => {
    const at = box(set.map((s) => s.raw));
    const key = `${set.map((s) => s.id)}@${Math.round(em / 6)}@${at.x0.toFixed(1)},${at.y0.toFixed(1)},${at.w.toFixed(1)},${at.h.toFixed(1)}`;
    let got = inked.get(key);
    if (!got) {
      const st = set.map((s) => smooth(s.raw));
      got = { set, st, b: box(st), ...read(st, em) };
      if (inked.size > 800) inked.clear();
      inked.set(key, got);
    }
    return { ...got, set };
  });
}
function rows(all: Letter[], em: number): Letter[][] {
  const ls = [...all].sort((a, b) => a.b.x0 - b.b.x0),
    out = [];
  for (const l of ls) {
    let best = null,
      gap = 1e9;
    for (const r of out) {
      const last = r.at(-1)!,
        dx = l.b.x0 - last.b.x1;
      const big = r.filter((q) => !FLAT.has(q.label)),
        ref = box((big.length ? big.slice(-3) : r.slice(-3)).flatMap((q) => q.st));
      const oy = Math.min(ref.y1, l.b.y1) - Math.max(ref.y0, l.b.y0);
      const raisedOn = !"+(/<>".includes(last.label) && !FLAT.has(last.label);
      const level =
        oy > 0.4 * Math.min(ref.h || 1, l.b.h || 1) ||
        (FLAT.has(l.label) && l.b.cy > ref.y0 - 4 && l.b.cy < ref.y1 + 0.2 * em) ||
        (!big.length && Math.abs(ref.cy - l.b.cy) < 0.5 * em);
      const tall = Math.max(
        ...(big.length ? big.slice(-3) : r).map((q) =>
          METRIC[q.label] && !FLAT.has(q.label)
            ? q.b.h / (METRIC[q.label].bottom - METRIC[q.label].top)
            : q.b.h
        )
      );
      const raised =
        raisedOn &&
        !FLAT.has(l.label) &&
        !"+(/<>".includes(l.label) &&
        dx > -0.35 * em &&
        dx < 0.75 * em &&
        l.b.h < 0.82 * tall &&
        l.b.y1 > last.b.y0 - 0.45 * tall &&
        l.b.y1 < last.b.cy + 0.15 * tall;
      if ((level || raised) && dx > -0.6 * em && dx < 1.7 * em && dx < gap) {
        best = r;
        gap = dx;
      }
    }
    if (best) best.push(l);
    else out.push([l]);
  }
  return out;
}
const SURE = 0.3;
/** What every stroke should look like. mode "own": the student's strokes, steadied, sized and set on a
 *  line; "neat": the letter itself where the reading is sure. Returns id -> strokes (the first stroke of a
 *  letter carries them all) and which letters were replaced. */
export function compose(items: Written[], look: InkLook, em0: number): Composed {
  const out = new Map<number, Pt[][]>(),
    changed: number[][] = [];
  if (look === "written") {
    for (const s of items) out.set(s.id, [s.raw]);
    return { out, changed, sets: items.map((s) => [s.id]), letters: [], em: em0 };
  }
  const all = letters(items, em0),
    found: Composed["letters"] = [];
  const ems = all
    .filter((l) => !FLAT.has(l.label) && l.sure >= SURE)
    .map((l) => l.b.h / (METRIC[l.label].bottom - METRIC[l.label].top))
    .filter((e) => e > 14);
  const page = ems.length ? mid(ems) : em0;
  for (const row of rows(all, em0)) {
    row.forEach((l, i) => {
      if (l.label === ")" && !row.slice(0, i).some((q) => q.label === "(")) {
        if (l.sure === 0.8) l.label = "1";
        else if (l.other) {
          l.label = l.other;
          l.sure = 0.4;
        } else l.sure = 0;
      }
      if (l.label === "(" && i === row.length - 1) l.sure = 0;
    });
    const known = row
      .filter((l) => !FLAT.has(l.label) && l.sure >= SURE)
      .map((l) => {
        const m = METRIC[l.label];
        const e = l.b.h / (m.bottom - m.top);
        return { l, e, base: l.b.y1 - (m.bottom - 1) * e };
      });
    let em = known.length ? mid(known.map((k) => k.e)) : page;
    if (Math.abs(em / page - 1) < 0.35) em = page;
    const high = (k: { l: Letter }) => {
      const q = row[row.indexOf(k.l) - 1];
      return q && !FLAT.has(q.label) && !"+(/<>".includes(q.label) && k.l.b.y1 < q.b.cy + 0.12 * em;
    };
    const low = known.filter((k) => k.e > 0.72 * em && !high(k));
    const base = low.length ? mid(low.map((k) => k.base)) : null;
    let right = -1e9;
    for (const l of row) {
      const keep = l.set.some((s) => s.keep),
        m = METRIC[l.label],
        k = known.find((q) => q.l === l);
      let size = em,
        line = base;
      const prev = row[row.indexOf(l) - 1],
        holds = prev && !prev.up && !FLAT.has(prev.label) && !"+(/<>".includes(prev.label);
      if (
        k &&
        base !== null &&
        holds &&
        !"+(/<>".includes(l.label) &&
        l.b.y1 < prev.b.cy + 0.12 * em &&
        l.b.h < 0.82 * em
      ) {
        size = 0.62 * em;
        line = base - 0.46 * em;
        l.up = true;
      }
      const fits =
        !keep &&
        l.sure >= SURE &&
        line !== null &&
        (FLAT.has(l.label) ||
          (k && Math.abs(k.base - line) < 0.75 * em && k.e > 0.4 * size && k.e < 2.4 * size));
      let st = l.st;
      if (keep) st = l.set.map((s) => s.raw);
      else if (fits && line !== null && look === "neat") {
        const wide =
          l.label === "-" || l.label === "="
            ? Math.max(0.42, Math.min(0.7, l.b.w / size)) / m.w
            : 1;
        st = letter(l.label, 0, line, size).map((s) => s.map((p) => ({ x: p.x * wide, y: p.y })));
        const w = box(st).w;
        st = st.map((s) => s.map((p) => ({ x: p.x + l.b.cx - w / 2, y: p.y })));
        changed.push(l.set.map((s) => s.id));
      } else if (fits && line !== null) st = own(l, line, size, m);
      // not sure what it is: still the student's own shape, but set on the row with its neighbors
      else if (
        line !== null &&
        !FLAT.has(l.label) &&
        l.b.h > 0.66 * em &&
        l.b.h < 1.5 * em &&
        Math.abs(l.b.y1 - line) < 0.4 * em
      )
        st = l.st.map((s) =>
          s.map((p) => ({
            x: l.b.cx + (p.x - l.b.cx) * (em / l.b.h),
            y: line + ((p.y - l.b.y1) * em) / l.b.h,
          }))
        );
      const b = box(st),
        gap = 0.1 * em,
        push =
          right > -1e8 && b.x0 < right + gap && b.x0 > right - 0.5 * em ? right + gap - b.x0 : 0;
      if (push && !keep) st = st.map((s) => s.map((p) => ({ x: p.x + push, y: p.y })));
      right = Math.max(right, b.x1 + push);
      out.set(l.set[0].id, st);
      for (const s of l.set.slice(1)) out.set(s.id, []);
      found.push({ label: l.label, sure: l.sure, up: !!l.up });
    }
  }
  return { out, changed, sets: all.map((l) => l.set.map((s) => s.id)), letters: found, em: page };
}
/** The student's own letter: their strokes at the row's size, on its line, drawn partway to the neat one. */
function own(l: Letter, line: number, size: number, m: (typeof METRIC)[string]): Pt[][] {
  const b = l.b,
    top = line + (m.top - 1) * size,
    h = (m.bottom - m.top) * size;
  if (l.label === ".") {
    const c = { x: b.cx, y: line - 1 };
    return [[c, { x: c.x + 0.5, y: c.y }]];
  }
  const flat = FLAT.has(l.label),
    sy = flat ? 1 : h / (b.h || 1),
    sx = flat ? 1 : Math.max(0.6, Math.min(1.6, (sy + (m.w * size) / (b.w || 1)) / 2));
  const put = l.st.map((s) =>
    s.map((p) => ({ x: b.cx + (p.x - b.cx) * sx, y: flat ? p.y : top + (p.y - b.y0) * sy }))
  );
  const goal = letter(l.label, 0, line, size),
    gw = box(goal).w,
    neat = goal.map((s) => s.map((p) => ({ x: p.x + b.cx - gw / 2, y: p.y })));
  if (flat)
    return put
      .map((s, i) => {
        const y = (neat[i] ?? neat[0])[0].y;
        return [
          { x: Math.min(s[0].x, s.at(-1)!.x), y },
          { x: Math.max(s[0].x, s.at(-1)!.x), y },
        ];
      })
      .sort((p, q) => p[0].y - q[0].y);
  if (l.sure <= 0.45) return put;
  // how far toward the neat letter: most of the way when the reading is plain, less when it is not
  const pull = 0.55 + 0.3 * Math.min(1, (l.sure - 0.45) / 0.25);
  const near = pair(put, neat);
  if (near)
    return near.map(([a, z]) => {
      const A = resample(a, 60),
        Z = resample(z, 60);
      return A.map((p, i) => ({
        x: p.x + (Z[i].x - p.x) * pull,
        y: p.y + (Z[i].y - p.y) * pull,
      }));
    });
  return drawTo(put, neat, pull);
}
/** A letter made with other strokes than the neat one (a 4 without lifting, say): every point moves
 *  toward the nearest place on the neat letter, and the line is calmed again after. */
function drawTo(put: Pt[][], neat: Pt[][], pull: number): Pt[][] {
  const Z = neat.flatMap((s) => evenly(s, 1.5));
  return put.map((s) =>
    smooth(
      evenly(s, 2.5).map((p) => {
        let q = Z[0],
          d = 1e9;
        for (const z of Z) {
          const e = (z.x - p.x) ** 2 + (z.y - p.y) ** 2;
          if (e < d) {
            d = e;
            q = z;
          }
        }
        return { x: p.x + (q.x - p.x) * pull, y: p.y + (q.y - p.y) * pull };
      }),
      0.7
    )
  );
}
/** Each stroke with the neat one it matches, turned the same way; null when they do not line up. */
function pair(a: Pt[][], z: Pt[][]): [Pt[], Pt[]][] | null {
  if (a.length !== z.length || a.length > 2) return null;
  const size = Math.max(box(z).w, box(z).h),
    off = (s: Pt[], t: Pt[]) => {
      const A = resample(s, 12),
        B = resample(t, 12);
      return A.reduce((n, p, i) => n + dist(p, B[i]), 0) / 12 / size;
    };
  const best = (s: Pt[], t: Pt[]): [number, Pt[]] => {
    const r = [...t].reverse(),
      f = off(s, t),
      g = off(s, r);
    return f <= g ? [f, t] : [g, r];
  };
  const ways = [a.map((s, i) => best(s, z[i]))];
  if (a.length === 2) ways.push([best(a[0], z[1]), best(a[1], z[0])]);
  ways.sort((p, q) => Math.max(...p.map((w) => w[0])) - Math.max(...q.map((w) => w[0])));
  return Math.max(...ways[0].map((w) => w[0])) < 0.3 ? a.map((s, i) => [s, ways[0][i][1]]) : null;
}
