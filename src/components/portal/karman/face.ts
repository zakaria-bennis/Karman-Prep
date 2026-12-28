// Karman's face, drawn from a pose: every part's attributes, for Face.tsx to put on the screen. The corners are the
// approved mark's own. Each also has a depth, so his head can turn, look up and lean. His outer corners are rounded a
// little, his eyes sit low and his brows are short and soft: he is young (founder, 2026-12-25). His ears grow out of
// his head: the foot of an ear is under the fur and never moves, and the ear folds there.
import { REST, clamp, type Pose } from "./pose";

export type Attrs = Record<string, string | number>;
/** Every part by name, with what it wears now. */
export type Parts = Record<string, Attrs>;
type P3 = readonly [number, number, number];
type P2 = readonly [number, number];

export const INK = "#24180F";
export const BROW = "#8A5218";
const RAD = Math.PI / 180;
/** How far from an outer corner its rounding begins. */
const ROUND = 5;
const EYE_X = 16.4;
const n = (v: number) => +v.toFixed(2);
const p2 = ([x, y]: P2) => `${n(x)} ${n(y)}`;
const between = (a: P2, b: P2, k: number): P2 => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
];
const mix = (a: string, b: string, k: number) =>
  `rgb(${[1, 3, 5]
    .map((i) => {
      const from = parseInt(a.slice(i, i + 2), 16);
      return Math.round(from + (parseInt(b.slice(i, i + 2), 16) - from) * k);
    })
    .join(" ")})`;

/** What the ears add on their own: they lag behind the head and swing on a little. One per ear. */
export type Swing = [number, number];

export function face(p: Pose, swing: Swing = [0, 0]): Parts {
  const cy = Math.cos(p.yaw * RAD);
  const sy = Math.sin(p.yaw * RAD);
  const cp = Math.cos(p.pitch * RAD);
  const sp = Math.sin(p.pitch * RAD);
  const NECK = -20;
  /** A point of the head as it is seen, turned. */
  const at = ([x, y, z]: P3): P2 => [
    x * cy + z * sy,
    NECK + (y - NECK) * cp - (z * cy - x * sy) * sp,
  ];
  const shape = (points: readonly P3[]) => `M${points.map((v) => p2(at(v))).join("L")}Z`;
  const out: Parts = {};
  out.head = {
    transform: `translate(${n(p.x)} ${n(p.y)}) rotate(${n(p.roll)} 0 6) translate(0 8) scale(${n(p.size * p.sx)} ${n(p.size * p.sy)}) translate(0 -8)`,
  };

  // ---- ears
  for (const [i, d] of [-1, 1].entries()) {
    const turn = clamp((d < 0 ? p.earL : p.earR) + d * swing[i], -24, 74) * d * RAD;
    const bx = d * 19;
    const by = -47;
    const bend = ([x, y, z]: P3): P3 => {
      const dx = d * x - bx;
      const dy = y - by;
      // 0 at the ear's foot, 1 at its tip
      const up = clamp((dx * d * 15 - dy * 33) / 1314);
      const fold = clamp(up / 0.42);
      const k = turn * fold * (2 - fold);
      const tall = dy * (1 + (p.earTall - 1) * up);
      return [
        bx + dx * Math.cos(k) - tall * Math.sin(k),
        by + dx * Math.sin(k) + tall * Math.cos(k),
        z,
      ];
    };
    const cut = (l: readonly P3[]) =>
      shape(
        l.flatMap((v, j) => {
          const w = l[(j + 1) % l.length];
          return [0, 0.25, 0.5, 0.75].map((m) =>
            bend([v[0] + (w[0] - v[0]) * m, v[1] + (w[1] - v[1]) * m, v[2] + (w[2] - v[2]) * m])
          );
        })
      );
    out[`ear${i}`] = {
      d: cut([
        [29, -34, -10],
        [30, -42, -8],
        [34, -80, -14],
        [8, -56, -5],
        [2, -50, -5],
      ]),
    };
    out[`tip${i}`] = {
      d: cut([
        [34, -80, -14],
        [32.2, -69, -12],
        [23, -72.6, -11],
      ]),
    };
    out[`inner${i}`] = {
      d: cut([
        [27, -43, -8],
        [30, -67, -12],
        [13.5, -54, -6],
      ]),
    };
  }

  // ---- the folded planes, with the outer corners rounded where planes meet on them
  const A = (d: number): P3 => [d * 40, -32, -12];
  const T: P3 = [0, -58, -4];
  const B: P3 = [0, -26, 17];
  const J = (d: number): P3 => [d * 30, 0, -2];
  const E = (d: number): P3 => [d * 16, -14, 14];
  const rim = [A(-1), T, A(1), J(1), [0, 8, 15] as P3, J(-1)].map(at);
  const corner = rim.map((c, i) => {
    const toward = (o: P2) =>
      between(c, o, Math.min(0.4, ROUND / (Math.hypot(o[0] - c[0], o[1] - c[1]) || 1)));
    const a = toward(rim[(i + 5) % 6]);
    const b = toward(rim[(i + 1) % 6]);
    const mid: P2 = [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4];
    return {
      mid: p2(mid),
      start: p2(a),
      end: p2(b),
      /** The first half of the rounding, up to its middle; the second, from there; and all of it. */
      to: `L${p2(a)}Q${p2(between(a, c, 0.5))} ${p2(mid)}`,
      from: `Q${p2(between(c, b, 0.5))} ${p2(b)}`,
      whole: `L${p2(a)}Q${p2(c)} ${p2(b)}`,
    };
  });
  const [aL, top, aR, jR, chin, jL] = corner;
  const point = (v: P3) => p2(at(v));
  const turned = clamp(p.yaw / 40, -1, 1);
  const lean = Math.abs(turned) * 0.7;
  const paint = (fill: string) => ({ fill, stroke: fill });
  out.top = { ...paint("#F6B652"), d: `M${aL.mid}${aL.from}${top.whole}${aR.to}L${point(B)}Z` };
  for (const [side, d, a] of [
    ["sideL", -1, aL],
    ["sideR", 1, aR],
  ] as const)
    out[side] = {
      ...paint(
        d < 0
          ? mix("#E89A2C", turned < 0 ? "#CC8020" : "#F0A638", lean)
          : mix("#CC8020", turned > 0 ? "#B8701A" : "#E0922A", lean)
      ),
      d: `M${a.mid}L${point(B)}L${point([0, -12, 18])}L${point([d * 16, -8, 14])}Z`,
    };
  out.cheekL = {
    d: `M${aL.mid}L${point(E(-1))}L${chin.mid}${chin.from}${jL.whole}${aL.to}Z`,
    ...paint(mix("#FFF8EE", "#F1E4D2", clamp(-turned))),
  };
  out.cheekR = {
    d: `M${aR.mid}${aR.from}${jR.whole}${chin.to}L${point(E(1))}Z`,
    ...paint(mix("#FFF8EE", "#F1E4D2", clamp(turned))),
  };
  out.muzzle = {
    ...paint("#FFF8EE"),
    d: `M${point(E(-1))}L${point([0, -24, 18])}L${point(E(1))}L${chin.mid}Z`,
  };
  // the light along his crown, just inside its edge
  const [[lx, ly], [rx, ry]] = [rim[0], rim[1]];
  const far = Math.hypot(rx - lx, ry - ly) || 1;
  const inset = `translate(${n((ly - ry) / far / 4)} ${n((rx - lx) / far / 4)})`;
  out.light = { d: `M${aL.end}L${top.start}`, transform: inset };
  out.rim = {
    d: `M${aL.mid}${aL.from}${top.whole}${aR.whole}${jR.whole}${chin.whole}${jL.whole}${aL.to}Z`,
  };

  // ---- cheeks, eyes and brows. What turns away from the viewer narrows.
  const wide = (d: number, o: number) =>
    clamp(Math.cos((p.yaw - d * o) * RAD) / Math.cos(o * RAD), 0.2, 1.15);
  for (const [i, d] of [-1, 1].entries()) {
    const [x, y] = at([d * 26, -16, 6]);
    out[`blush${i}`] = {
      cx: n(x),
      cy: n(y),
      rx: n(6.7 * p.cheeks * wide(d, 32)),
      ry: n(3.8 * p.cheeks),
      opacity: n(clamp(p.blush)),
    };
    const open = d < 0 ? p.openL : p.openR;
    const shut = (d < 0 ? p.shutL : p.shutR) || Math.round(p.shut);
    const w = wide(d, 14);
    const [ex, ey] = at([d * EYE_X, -25.4, 12]);
    const big = 1.2 * (1 + (p.eyes - 1) * 0.6);
    const rx = 6 * big * w;
    const ry = 6.8 * big * Math.max(0.1, open);
    const cx = ex + p.lookX;
    const cyy = ey + p.lookY;
    const k = Math.min(1, open);
    const small = open < 0.4 ? open * 2.5 : 1;
    out[`open${i}`] = { opacity: shut ? 0 : 1 };
    out[`ball${i}`] = { cx: n(cx), cy: n(cyy), rx: n(rx), ry: n(ry) };
    out[`glow${i}`] = { cx: n(cx), cy: n(cyy + ry * 0.62), rx: n(rx * 0.74), ry: n(ry * 0.42) };
    const spark = (a: number, b: number, r: number) => ({
      cx: n(cx + a * w * big),
      cy: n(cyy + b * k * big),
      r: n(r * big * small),
    });
    out[`spark${i}`] = spark(2.4, -2.8, 2.3 * (1 + Math.min(1, p.shine) * 0.16));
    out[`glint${i}`] = spark(-2, 3, 1.05);
    // the lids: the upper comes down and leans, the lower is pushed up by the cheek
    const upper = cyy - ry - 0.6 + p.lidUp * ry * 2;
    const slant = -p.lidTilt * d;
    const lower = cyy + ry + 0.6 - p.lidLow * ry * 2;
    const W = rx + 2;
    out[`lids${i}`] = {
      d: `M${n(cx - W)} ${n(upper - slant)}Q${n(cx)} ${n(upper - 1.2)} ${n(cx + W)} ${n(upper + slant)}L${n(cx + W)} ${n(lower + 1)}Q${n(cx)} ${n(lower - 1.6)} ${n(cx - W)} ${n(lower + 1)}Z`,
    };
    const q = rx * Math.sqrt(clamp(1 - ((upper - cyy) / ry) ** 2)) + 0.9;
    out[`lid${i}`] = {
      d: `M${n(cx - q)} ${n(upper - slant * 0.75)}Q${n(cx)} ${n(upper - 1.2)} ${n(cx + q)} ${n(upper + slant * 0.75)}`,
      opacity: !shut && p.lidUp > 0.06 ? 1 : 0,
    };
    const u = 6.2 * w;
    out[`shut${i}`] = {
      d:
        shut === 2
          ? `M${n(ex - u)} ${n(ey - 0.4)}Q${n(ex)} ${n(ey + 6)} ${n(ex + u)} ${n(ey - 0.4)}`
          : shut === 3
            ? `M${n(ex + d * u)} ${n(ey - 4.6)}L${n(ex - d * u * 0.75)} ${n(ey)}L${n(ex + d * u)} ${n(ey + 4.6)}`
            : `M${n(ex - u)} ${n(ey + 1.6)}Q${n(ex)} ${n(ey - 7.4)} ${n(ex + u)} ${n(ey + 1.6)}`,
      opacity: shut ? 1 : 0,
    };
    const [bx, by0] = at([d * 14, -40.1, 9]);
    const by = by0 + 0.2 - (p.browUp + (d < 0 ? p.browL : p.browR)) * 0.42;
    const bw = 3.7 * w;
    const inner = p.browSlant * 0.72;
    out[`brow${i}`] = {
      d: `M${n(bx - d * bw)} ${n(by + inner)}Q${n(bx)} ${n(by - 1.4)} ${n(bx + d * bw)} ${n(by - inner)}`,
      opacity: n(clamp(p.brows)),
    };
  }

  // ---- nose and mouth
  const front = wide(0, 0);
  const [nx, ny] = at([0, -12.8, 24]);
  out.nose = {
    d: `M${n(nx - 3.7 * front)} ${n(ny - 1.63)}L${n(nx + 3.7 * front)} ${n(ny - 1.63)}L${n(nx)} ${n(ny + 2.07)}Z`,
  };
  const [mx, my] = at([p.mouthX, -7.2, 20]);
  const w = p.mouthWide * front * 0.78;
  const o = p.mouthOpen * 0.78;
  let lip = `M${n(mx - w)} ${n(my - p.mouthTilt)}Q${n(mx)} ${n(my + p.smile)} ${n(mx + w)} ${n(my + p.mouthTilt)}`;
  if (p.crook > 0.75)
    lip = `M${n(mx - w)} ${n(my + 1.1)}Q${n(mx - w * 0.1)} ${n(my + 0.9)} ${n(mx + w)} ${n(my - 1.3)}`;
  let jaw = `${lip}C${n(mx + w * 1.02)} ${n(my + o * 0.75)} ${n(mx + w * 0.55)} ${n(my + o * 1.06)} ${n(mx)} ${n(my + o * 1.06)}C${n(mx - w * 0.55)} ${n(my + o * 1.06)} ${n(mx - w * 1.02)} ${n(my + o * 0.75)} ${n(mx - w)} ${n(my - p.mouthTilt)}Z`;
  if (p.smile < 3 && o > 5) {
    // wide open without a smile (a gasp, a yawn): a round mouth
    const r = Math.max(w, o * 0.5);
    const side = n(my + o * 0.42);
    lip = `M${n(mx - r)} ${side}C${n(mx - r)} ${n(my - o * 0.16)} ${n(mx + r)} ${n(my - o * 0.16)} ${n(mx + r)} ${side}`;
    jaw = `${lip}C${n(mx + r)} ${n(my + o * 1.26)} ${n(mx - r)} ${n(my + o * 1.26)} ${n(mx - r)} ${side}Z`;
  }
  const parted = o > 0.8 && p.crook < 0.75 ? 1 : 0;
  out.mouth = { d: lip };
  out.hole = { d: jaw, opacity: parted };
  out.jaw = { d: jaw };
  out.tongue = {
    cx: n(mx),
    cy: n(my + o * 1.02),
    rx: n(w * 0.62),
    // never under zero: while his mouth closes it can pass a little beyond shut, and a browser calls that an error
    ry: n(Math.max(0, o * 0.36)),
    opacity: parted,
  };
  const [dx, dy0] = at([28, -43, 0]);
  const dy = dy0 + p.sweat * 9;
  out.sweat = {
    d: `M${n(dx)} ${n(dy - 5.6)}C${n(dx + 1.6)} ${n(dy - 2.6)} ${n(dx + 3)} ${n(dy - 0.8)} ${n(dx + 3)} ${n(dy + 1)}A3 3 0 0 1 ${n(dx - 3)} ${n(dy + 1)}C${n(dx - 3)} ${n(dy - 0.8)} ${n(dx - 1.6)} ${n(dy - 2.6)} ${n(dx)} ${n(dy - 5.6)}Z`,
    opacity: n(p.sweat > 0 && p.sweat < 1 ? Math.sin(p.sweat * Math.PI) : 0),
  };
  // what he wears goes where the crown of his head goes
  const crown = at([0, -40, 4]);
  out.wear = { transform: `translate(${n(crown[0])} ${n(crown[1] + 40)})` };
  return out;
}

/** His everyday face. */
export const RESTING: Parts = face(REST);

/** The ears' own swing, step by step: a spring on each, pushed by how fast the head moves. */
export function swinging() {
  const ears = [
    { a: 0, v: 0 },
    { a: 0, v: 0 },
  ];
  let before: Pose | null = null;
  return (p: Pose, dt: number): Swing => {
    if (before && dt > 0) {
      const roll = (p.roll - before.roll) / dt;
      const drop = (p.y - before.y) / dt;
      const yaw = (p.yaw - before.yaw) / dt;
      const steps = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / steps;
      ears.forEach((ear, i) => {
        const push = clamp(-roll * 0.05 - yaw * 0.035 + (i ? 1 : -1) * drop * 0.045, -24, 24);
        for (let s = 0; s < steps; s++) {
          ear.v += ((push - ear.a) * 420 - ear.v * 21) * h;
          ear.a += ear.v * h;
        }
      });
    }
    before = p;
    return [ears[0].a, ears[1].a];
  };
}
