// Cuts the outlines of the footer's solid letters (src/lib/valley/lake/letters.ts) from the logo's own strokes,
// so the word on the lake is the logo and nothing near it. Run it again if the logo's letters ever change:
//   npx tsx scripts/dev/lake-letters.ts
// How: every place is measured by how far it lies inside a stroke, and each outline is drawn BEVEL units inside
// the edge (the rounded edge then grows back out to the logo's own line). Points are 2.4 units apart, in tenths.
import { writeFileSync } from "node:fs";
import { contours } from "d3";
import { logoMarkup } from "../../src/lib/brand/logo";
import { BEVEL } from "../../src/lib/valley/lake/letters-size";

type P = [number, number];
const PAD = 6;
const GRID = 1.25;
const TOP = -170;
const STEP = 2.4;

/** A stroke's middle line as points: the logo uses M, L, V, C and half circles only. */
function strokes(d: string): P[][] {
  const out: P[][] = [];
  let at: P = [0, 0];
  let line: P[] = [];
  for (const [, cmd, rest] of d.matchAll(/([MLVCa])([^MLVCa]*)/g)) {
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const go = (f: (t: number) => P, count: number) => {
      for (let i = 1; i <= count; i++) line.push(f(i / count));
      at = line[line.length - 1];
    };
    const from = at;
    if (cmd === "M") {
      at = [n[0], n[1]];
      line = [at];
      out.push(line);
    } else if (cmd === "L" || cmd === "V") {
      const to: P = cmd === "V" ? [from[0], n[0]] : [n[0], n[1]];
      go((t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], 24);
    } else if (cmd === "C") {
      go((t) => {
        const u = 1 - t;
        const axis = (k: 0 | 1) =>
          u ** 3 * from[k] + 3 * u * u * t * n[k] + 3 * u * t * t * n[2 + k] + t ** 3 * n[4 + k];
        return [axis(0), axis(1)];
      }, 32);
    } else {
      /* two half circles, there and back: each "rx,ry 0 1,0 dx,0" */
      for (let i = 0; i < n.length; i += 7) {
        const start = at;
        const r = n[i + 5] / 2;
        go(
          (t) => [start[0] + r - r * Math.cos(t * Math.PI), start[1] + r * Math.sin(t * Math.PI)],
          48
        );
      }
    }
  }
  return out;
}

function far(p: P, a: P, b: P): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1);
  const k = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
}

/** The same ring with its points evenly spaced and its corners eased, y up. */
function even(ring: number[][]): P[] {
  const q = ring.slice(0, -1).map(([x, y]): P => [x * GRID - PAD, -(y * GRID + TOP - PAD)]);
  const cum = [0];
  q.forEach((e, i) => {
    const n = q[(i + 1) % q.length];
    cum.push(cum[i] + Math.hypot(n[0] - e[0], n[1] - e[1]));
  });
  const len = cum[q.length];
  const count = Math.round(len / STEP);
  let pts: P[] = [];
  for (let i = 0, j = 0; i < count; i++) {
    const d = (i / count) * len;
    while (cum[j + 1] < d) j++;
    const t = (d - cum[j]) / (cum[j + 1] - cum[j] || 1);
    const [a, b] = [q[j], q[(j + 1) % q.length]];
    pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  for (let round = 0; round < 2; round++)
    pts = pts.map((e, i) => {
      const a = pts[(i + count - 1) % count];
      const b = pts[(i + 1) % count];
      return [e[0] / 2 + (a[0] + b[0]) / 4, e[1] / 2 + (a[1] + b[1]) / 4];
    });
  return pts;
}

const area = (r: P[]) =>
  r.reduce((sum, [x, y], i) => {
    const [nx, ny] = r[(i + 1) % r.length];
    return sum + x * ny - nx * y;
  }, 0) / 2;

const LETTER =
  /<g data-part="(k|a1|r|m|a2|n)"><g transform="translate\(([\d.]+) 0\)">((?:<path d="[^"]+"\/>)+)<\/g><\/g>/g;
const letters = [...logoMarkup("x").matchAll(LETTER)].map(([, name, x, paths]) => {
  const lines = [...paths.matchAll(/d="([^"]+)"/g)].flatMap(([, d]) => strokes(d));
  const width = Math.max(...lines.flat().map((p) => p[0])) + 13;
  const w = Math.ceil((width + PAD * 2) / GRID);
  const h = Math.ceil((178 + PAD * 2) / GRID);
  const inside: number[] = [];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const p: P = [(i + 0.5) * GRID - PAD, (j + 0.5) * GRID + TOP - PAD];
      let d = 1e9;
      for (const l of lines)
        for (let k = 0; k < l.length - 1; k++) d = Math.min(d, far(p, l[k], l[k + 1]));
      d -= 13;
      /* the first a's bowl is filled: the fox's head is laid on it */
      if (name === "a1") d = Math.min(d, Math.hypot(p[0] - 52, p[1] + 52) - 44);
      inside.push(-d);
    }
  const shape = contours().size([w, h]).smooth(true).contour(inside, BEVEL);
  const rings = shape.coordinates[0].map((ring, i) => {
    const pts = even(ring);
    /* the outside runs one way round and a hole the other, so "away from the letter" is one rule for both */
    return area(pts) > 0 === (i === 0) ? pts : pts.reverse();
  });
  return { name, x: Number(x), width, rings };
});
if (letters.length !== 6) throw new Error(`the logo has ${letters.length} letters here, not 6`);

const text = (ring: P[]) => ring.map((p) => p.map((v) => Math.round(v * 10)).join(",")).join(" ");
writeFileSync(
  "src/lib/valley/lake/letters-outline.ts",
  `// Made by scripts/dev/lake-letters.ts from the logo. Do not edit by hand.\n\n` +
    `/** Each letter: where it starts and how wide it is in the logo, and its outline (then its holes) as points in\n *  tenths of the logo's units, y up. */\n` +
    `export const OUTLINES: { name: string; x: number; width: number; rings: string[] }[] = ${JSON.stringify(
      letters.map((l) => ({ ...l, rings: l.rings.map(text) })),
      null,
      2
    )};\n`
);
console.log(letters.map((l) => `${l.name} ${l.rings.map((r) => r.length).join("+")}`).join(", "));
