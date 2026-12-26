// The red panda, drawn from a pose. Its own anatomy: a broad rust face with white brows that say what it feels, white cheeks it
// can puff, two dark marks that run down from its eyes, and ears edged in long white fur that each move on their own.
import { leafEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
import { REDPANDA_ACTS } from "./redpandaActs";
import {
  RAD,
  clamp,
  facet,
  hull,
  mix3,
  n,
  planeOf,
  shape,
  turning,
  type Tones,
  type V2,
  type V3,
} from "./solid";

export type RedPandaPose = Held & {
  /** Each ear: degrees out from straight up, and how far its cup is turned to the side. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  /** Its white brows, each: 1 raised, -1 low; `worry`: their inner ends up. */
  browL: number;
  browR: number;
  worry: number;
  /** Its cheeks puffed out, 0 to 1. */
  cheek: number;
  fluff: number;
  nose: number;
  wag: number;
  tongue: number;
  mouth: number;
  grin: number;
  lookX: number;
  lookY: number;
  lean: number;
  low: number;
  eyes: number;
  blush: number;
};
const REST: RedPandaPose = {
  x: 0,
  y: 0,
  roll: 0,
  yaw: 0,
  pitch: 0,
  size: 1,
  sx: 1,
  sy: 1,
  lidL: 0,
  lidR: 0,
  smile: 0,
  well: 0,
  earL: 32,
  earR: 32,
  turnL: 8,
  turnR: 8,
  browL: 0,
  browR: 0,
  worry: 0,
  cheek: 0,
  fluff: 0,
  nose: 0,
  wag: 0,
  tongue: 0,
  mouth: 0,
  grin: 1,
  lookX: 0,
  lookY: 0,
  lean: 0,
  low: 0,
  eyes: 1,
  blush: 0.45,
};

const FUR: Tones = ["#8d3f15", "#cb662a", "#ea9353"],
  DEEP: Tones = ["#6f2f0f", "#a34d1d", "#c96f38"],
  CREAM: Tones = ["#cdb898", "#f7ebd8", "#fffaf0"],
  MARK: Tones = ["#571f08", "#823510", "#a34d22"],
  BELLY: Tones = ["#24150f", "#3f271c", "#5d3f30"],
  NOSE: Tones = ["#120c09", "#2c1f18", "#665247"];
const EAR = {
    fur: CREAM,
    inner: ["#5c2509", "#8a3d14", "#ae5a29"] as Tones,
    tip: CREAM,
    back: DEEP,
  },
  WIDE = [12.4, 13.6, 12, 8.4, 2.4] as const;
const LINE = "#3b2015",
  NONE: Worn = { behind: "", front: "", shade: "" };
const ROOT = [
    [-6.5, -19],
    [6.5, -19],
    [14.5, -11.5],
    [11.5, -1.6],
    [0, 2],
    [-11.5, -1.6],
    [-14.5, -11.5],
  ] as const,
  FRONT = [
    [-4.4, -16],
    [4.4, -16],
    [9.4, -11],
    [7.2, -5],
    [0, -3.6],
    [-7.2, -5],
    [-9.4, -11],
  ] as const;
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);

function draw(
  p: RedPandaPose,
  lag: Lag,
  worn: Solids,
  id: string,
  { head: hatted }: Has = {}
): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    o = clamp(p.mouth) * 12.5;
  const T = P(0, -57, -5),
    F = P(0, -45, 14),
    R = P(0, -24, 20),
    D = P(p.wag * 0.6, 10 + o * 0.6, 9);
  const side = (d: number) => ({
    A: P(d * 21, -55, -5),
    S: P(d * 37, -42, -5),
    B: P(d * 9, -44, 14),
    C: P(d * 29, -36, 9),
    K: P(d * (42 + p.cheek * 3), -19 + p.cheek * 2, -2),
    E: P(d * 18, -20, 17.5),
    J: P(d * (27 + p.cheek * 5), 3 + o * 0.3 - p.cheek, 5),
    r: P(d * 7, -24, 19.5),
    H: P(d * 34, -41, -26),
    G: P(d * 31, -5, -22),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, ...[L, Q].flatMap((s) => [s.A, s.S, s.K, s.J, s.H, s.G])]);
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");

  const ears = [-1, 1].map((d) =>
    leafEar(
      turn,
      d,
      [d * (hatted ? 30 : 26), hatted ? -42 : -46.5, -7],
      27,
      WIDE,
      {
        out: (d < 0 ? p.earL : p.earR) + (hatted ? 16 : 0),
        turned: d < 0 ? p.turnL : p.turnR,
        fold: 0,
        swing: lag.own[0] * 0.6,
      },
      EAR
    )
  );

  // ---- its cheeks: long white fur, dark fur under the chin
  // what is under its chin hangs behind the things round its neck
  let fur = "",
    beard = "";
  for (const d of [-1, 1]) {
    const sw = lag.own[1] * 0.14,
      out = 1 + Math.min(p.fluff + p.cheek * 0.5, 1.3) * 0.4,
      lock = (a: V3, b: V3, x: number, y: number, tones: Tones, under = false) => {
        const m = mix3(a, b, 0.5),
          t = P(d * x + sw, y, -6),
          e: V3 = [m[0] + (t[0] - m[0]) * out, m[1] + (t[1] - m[1]) * out, t[2]];
        const two = facet([a, m, e], tones) + facet([m, b, e], tones);
        if (under) beard += two;
        else fur += two;
      };
    fur += facet(
      [P(d * 40, -26, -5), P(d * 47, -14, -5), P(d * 46, 0, -4), P(d * 34, 0, -2)],
      CREAM
    );
    lock(P(d * 24, 1, 0), P(d * 6, 8, 0), 19, 17, BELLY, true);
    lock(P(d * 36, -8, -4), P(d * 18, 6, -1), 35, 13, BELLY, true);
    lock(P(d * 36, -38, -8), P(d * 42, -24, -6), 48, -25, FUR);
    lock(P(d * 40, -29, -6), P(d * 41, -13, -4), 52, -12, CREAM);
    lock(P(d * 41, -17, -4), P(d * 32, -1, -1), 47, 3, CREAM);
  }

  // ---- the head
  let head = `<path d="${shape(skull)}" fill="${DEEP[1]}" stroke="${DEEP[1]}" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const [d, s] of [
    [-1, L],
    [1, Q],
  ] as const) {
    head +=
      seen(d, [T, s.A, s.B, F], FUR) +
      seen(d, [s.A, s.S, s.C, s.B], FUR) +
      seen(d, [s.S, s.K, s.C], FUR) +
      seen(d, [F, s.B, s.r, R], FUR) +
      seen(d, [s.B, s.C, s.E, s.r], FUR) +
      seen(d, [s.C, s.K, s.E], FUR) +
      seen(d, [s.K, s.J, s.E], CREAM) +
      seen(d, [s.E, s.J, D, R], FUR) +
      seen(d, [R, s.r, s.E], FUR) +
      seen(d, [s.K, s.G, s.J], DEEP);
    // white brows, and the dark marks from its eyes to its jaw
    const w1 = mix3(s.B, s.A, 0.3),
      w2 = mix3(s.C, s.A, 0.42),
      w3 = mix3(s.B, s.C, 0.72),
      w4 = mix3(s.B, s.C, 0.18);
    const up = (d < 0 ? p.browL : p.browR) * 3.4,
      brow = (v: V3, inner: number): V3 => [v[0], v[1] - up - p.worry * (inner * 4.4 - 1.4), v[2]];
    head +=
      seen(
        d,
        [
          brow(mix3(w1, w4, 0.35), 1),
          brow(mix3(w1, w2, 0.28), 0.8),
          brow(mix3(w1, w2, 0.72), 0.3),
          brow(mix3(w2, w3, 0.4), 0),
          brow(mix3(w3, w4, 0.2), 0.2),
          brow(mix3(w3, w4, 0.75), 0.8),
        ],
        CREAM
      ) +
      seen(
        d,
        [mix3(s.E, s.C, 0.1), mix3(s.E, s.K, 0.36), mix3(s.J, s.K, 0.16), mix3(s.J, D, 0.34)],
        MARK
      );
  }

  // ---- the eyes: dark and shining
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 17.4, -29.5, 16),
      turned = clamp(Math.cos((p.yaw + d * 24) * RAD) / Math.cos(24 * RAD), 0.2, 1.08);
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      6.8 * p.eyes,
      7.3 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#e18a4a" : "#d67736", d < 0 ? "#cf6c30" : "#a9501f", "#8a4a24"]
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 32, -12.5, 7);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(5.6 * turned)}" ry="3.4" fill="#f2836d" opacity="${n(p.blush * 0.7)}"/>`;
    }
  }

  // ---- the white muzzle, its mouth and its small dark nose
  const M = (x: number, y: number, z: number) => {
    const far = (z - 17) / 12;
    return P(x + p.wag * 4 * far, y - p.nose * 2.8 * far, z);
  };
  const root = ROOT.map(([x, y]) => M(x, y, 17)),
    front = FRONT.map(([x, y]) => M(x, y, 27)),
    face = M(0, -10, 28.6),
    g = p.grin,
    mid = M(0, -5.6, 28),
    low = M(p.wag * 0.4, 1.4 + o, 23),
    end = (d: number): V3 => M(d * (9.6 + g * 1.8), -2.6 - g * 2.9, 22.5),
    a = end(-1),
    b = end(1),
    cx = low[0];
  let muz = `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 8.6)} ${n(low[1] + 4.8)} ${n(cx)} ${n(low[1] + 4.8)}Q${n(cx + 8.6)} ${n(low[1] + 4.8)} ${n(b[0])} ${n(b[1])}Z" fill="#e8d9bf"/>`;
  if (o > 0.4)
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 8)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + 8)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] - 2)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#571d1b"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="6" ry="${n(o * 0.42)}" fill="#ee8f88"/></g>`;
  if (p.tongue > 0.03) {
    const k = clamp(p.tongue),
      y0 = mid[1] + 1.4 + o * 0.4,
      ty = low[1] + 4.4 * k;
    muz += `<path d="M${n(cx - 3.6)} ${n(y0)}C${n(cx - 4.4)} ${n(ty)} ${n(cx - 3)} ${n(ty + 1.5)} ${n(cx)} ${n(ty + 1.5)}C${n(cx + 3)} ${n(ty + 1.5)} ${n(cx + 4.4)} ${n(ty)} ${n(cx + 3.6)} ${n(y0)}Z" fill="#ee8f8b" stroke="#c96a68" stroke-width=".8"/>`;
  }
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7,
      f = [root[i], root[j], front[j], front[i]];
    if (area(f) > 0) muz += facet(f, CREAM);
  }
  for (let i = 0; i < 7; i++) {
    const f = [front[i], front[(i + 1) % 7], face];
    if (area(f) > 0) muz += facet(f, CREAM);
  }
  for (const d of [-1, 1]) {
    const e = end(d),
      m = M(d * 4.9, -1.6 + g * 0.6, 26.5);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  const rim = [
      [-6.4, -17],
      [0, -18.6],
      [6.4, -17],
      [4, -12],
      [0, -10.4],
      [-4, -12],
    ].map(([x, y]) => M(x, y, 28)),
    top = M(0, -15.2, 32),
    foot = M(0, -10.4, 29);
  muz +=
    `<path d="M${n(foot[0])} ${n(foot[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LINE}" stroke-width="1.6"/>` +
    rim.map((v, i) => facet([v, rim[(i + 1) % 6], top], NOSE)).join("");
  const wet = M(-2, -16.8, 31);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="1.9" ry=".9" fill="#fff" opacity=".6" transform="rotate(-10 ${n(wet[0])} ${n(wet[1])})"/>`;

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -54.5, -4], tip: 9, lean: -4, wide: 0.9, brim: 33 },
      eyes: {
        x: 17.4,
        y: [-29.5, -29.5],
        z: 22,
        r: 11,
        bend: 0.4,
        arm: [
          [28.4, -2, 15],
          [35, -3.4, 6],
          [40, -5, -4],
          [41.6, -5, -13],
        ],
        bridge: [
          [6.6, -2.6, 25.5],
          [2.6, -4.6, 26.5],
        ],
      },
      neck: { wide: 31, deep: 23, y: 14 },
    };
  const on = { turn, neck, yaw: p.yaw, lag, id, fit },
    ht = worn.head?.(on) ?? NONE,
    gl = worn.eyes?.(on) ?? NONE,
    sc = worn.neck?.(on) ?? NONE;
  const place = (roll: number, k = 1, middle = 0) =>
    `translate(${n(p.x)} ${n(p.y)}) rotate(${n(roll)} 0 ${middle}) translate(0 9) scale(${n(p.size * (1 + (p.sx - 1) * k))} ${n(p.size * (1 + (p.sy - 1) * k))}) translate(0 -9)`;
  const chin = shape(
      hull([L.S, L.K, L.J, D, Q.J, Q.K, Q.S, T]).map(([x, y]) => [x * 1.03, y + 4.2] as V2)
    ),
    inside = (svg: string) => svg && `<g clip-path="url(#${id}skull)">${svg}</g>`;
  return {
    neckAt: place(p.roll * 0.3, 0.3, 6),
    neck: sc.behind.replace(
      "<!--chin-->",
      `<g clip-path="url(#${id}wool)"><path d="${chin}" fill="#0d2c55" opacity=".4"/></g>`
    ),
    mane: beard,
    chin,
    headAt: place(p.roll),
    skull: shape(skull),
    body:
      ht.behind +
      ears.map((e) => e.svg).join("") +
      fur +
      head +
      inside(blush) +
      inside(gl.shade) +
      eyes +
      muz +
      inside(ht.shade),
    over: "",
    eyes: gl.front,
    hat: ht.front,
    plane: {
      head: planeOf(turn, 3),
      eyes: planeOf(turn, 20),
      side: planeOf(turn, 5),
      neck: planeOf(neck, 14),
    },
  };
}

export const REDPANDA: Animal<RedPandaPose> = {
  rest: REST,
  acts: REDPANDA_ACTS,
  draw,
  order: ["eyes", "side", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.05 - by.yaw * 0.05 - by.x * 0.06, stiff: 190, calm: 10 },
    { push: (by: Held) => -by.yaw * 0.1 - by.x * 0.18 - by.roll * 0.12, stiff: 80, calm: 5.5 },
  ],
  // it puffs its cheeks as round as they go
  blowing: (b) => ({
    pitch: 6 * b.inhale - 10 * b.breath - 4 * b.worried,
    y: 4 * b.breath - 3 * b.inhale,
    nose: 0.4 * b.inhale,
    cheek: 1 * b.inhale + 0.3 * b.breath,
    worry: 0.9 * b.worried,
    browL: 0.5 * b.inhale + 1 * b.startled,
    browR: 0.5 * b.inhale + 1 * b.startled,
    fluff: 0.3 * b.inhale + 1 * b.startled,
    earL: 32 + 16 * b.breath + 26 * b.worried - 16 * b.startled,
    earR: 32 + 16 * b.breath + 26 * b.worried - 16 * b.startled,
    mouth: 0.2 * b.breath + 0.5 * b.startled + 0.35 * b.glad,
    grin: 0.8 - 1.2 * b.worried - 1 * b.breath + 0.6 * b.glad,
    lidL: Math.max(b.blink, 0.14 * b.breath),
    lidR: Math.max(b.blink, 0.14 * b.breath),
    lean: 1.6 * b.worried + 1.6 * b.breath,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.18 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.45 + 0.5 * b.glad,
  }),
};
