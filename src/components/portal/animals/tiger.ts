// The tiger, drawn from a pose. Her own anatomy: a broad heavy head, small round ears, white over her eyes and down her cheeks,
// green gold eyes, a wide pink nose, and stripes that lie on the planes of her face and turn with them. She burns bright: when
// something gets going in her, her stripes light like embers, and when it really gets going, some of them fly.
import { roundEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
import {
  RAD,
  clamp,
  facet,
  flat,
  hull,
  mix,
  mix3,
  n,
  planeOf,
  shape,
  turning,
  type Tones,
  type V2,
  type V3,
} from "./solid";
import { TIGER_ACTS } from "./tigerActs";

export type TigerPose = Held & {
  /** Each ear: degrees it leans down and out, and how far its cup is turned to the side. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  /** How brightly her stripes burn, 0 to 1; where the flicker is; and the embers that fly, from 0, not yet, to 1, gone out. */
  glow: number;
  flick: number;
  spark: number;
  pupil: number;
  ruff: number;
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
const REST: TigerPose = {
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
  earL: 14,
  earR: 14,
  turnL: 12,
  turnR: 12,
  glow: 0,
  flick: 0,
  spark: 0,
  pupil: 0.68,
  ruff: 0,
  nose: 0,
  wag: 0,
  tongue: 0,
  mouth: 0,
  grin: 1,
  lookX: 0,
  lookY: 0,
  lean: 0.3,
  low: 0,
  eyes: 1,
  blush: 0.4,
};

const FUR: Tones = ["#a8500f", "#ea8a2c", "#ffb55e"],
  DEEP: Tones = ["#8d430d", "#cf7420", "#f09c48"],
  CREAM: Tones = ["#d3bfa2", "#fbf1e0", "#fffdf6"],
  BAR: Tones = ["#1d1512", "#37271f", "#5a4335"],
  NOSE: Tones = ["#a34c50", "#dc7f82", "#f7b3b0"];
const EAR = { fur: FUR, inner: ["#c9ab8c", "#f4e2cb", "#fff6e8"] as Tones, back: BAR };
const LINE = "#3f2a1d",
  NONE: Worn = { behind: "", front: "", shade: "" };
const ROOT = [
    [-6.6, -20],
    [6.6, -20],
    [16, -12],
    [12.4, -1.6],
    [0, 2],
    [-12.4, -1.6],
    [-16, -12],
  ] as const,
  FRONT = [
    [-4.6, -17],
    [4.6, -17],
    [10.4, -11],
    [7.8, -4.8],
    [0, -3.4],
    [-7.8, -4.8],
    [-10.4, -11],
  ] as const;
/** An ember: where it starts, how it drifts, how high it goes, how large it is, and when. */
const EMBERS = [
  [-38, -22, -9, 58, 2.1, 0],
  [35, -30, 10, 56, 2.5, 0.06],
  [-22, -52, 7, 44, 1.7, 0.16],
  [44, -8, 5, 62, 1.8, 0.2],
  [17, -56, -8, 46, 2.2, 0.1],
  [-45, -4, 4, 54, 1.6, 0.26],
  [4, -58, 5, 40, 1.5, 0.3],
] as const;
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
type Quad = readonly [V3, V3, V3, V3];
/** A place on a plane of her face: `u` along its top edge, `v` down. */
const on4 = ([a, b, c, d]: Quad, u: number, v: number) => mix3(mix3(a, b, u), mix3(d, c, u), v);

function draw(
  p: TigerPose,
  lag: Lag,
  worn: Solids,
  id: string,
  { head: hatted, eyes: glasses }: Has = {}
): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    o = clamp(p.mouth) * 14;
  const T = P(0, -57, -5),
    F = P(0, -45, 14.5),
    R = P(0, -25, 22),
    D = P(p.wag * 0.6, 10 + o * 0.6, 9);
  const side = (d: number) => ({
    A: P(d * 21, -55, -5),
    S: P(d * 36.5, -43, -6),
    B: P(d * 10, -44, 14.5),
    C: P(d * 29.5, -35, 8.5),
    K: P(d * 41.5, -20, -3),
    E: P(d * 18.5, -19.5, 18),
    J: P(d * 28.5, 3 + o * 0.3, 4.5),
    r: P(d * 7.6, -25, 21),
    H: P(d * 34, -42, -26),
    G: P(d * 32, -5, -22),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, ...[L, Q].flatMap((s) => [s.A, s.S, s.K, s.J, s.H, s.G])]);
  const seen = (d: number, pts: V3[], tones: Tones, more = "") =>
    d * area(pts) > 0 ? facet(pts, tones, more) : "";
  let lit = 0;
  /** One stripe, and the fire in it: its edge stays dark, and its heart goes red and then gold. */
  const stripe = (d: number, pts: V3[]) => {
    const k = p.glow > 0.01 ? clamp(p.glow * (1 + 0.42 * Math.sin(lit++ * 2.3 + p.flick))) : 0;
    if (k < 0.03 || d * area(pts) <= 0) return seen(d, pts, BAR);
    const mean = (i: number) => pts.reduce((t, v) => t + v[i], 0) / pts.length,
      heart: V3 = [mean(0), mean(1), mean(2)],
      core = (far: number, fill: string) =>
        flat(
          pts.map((v) => mix3(heart, v, far)),
          fill
        );
    return (
      facet(pts, BAR) +
      core(0.74, k < 0.5 ? mix(BAR[1], "#d8400f", k * 2) : mix("#d8400f", "#ff8a1e", k * 2 - 1)) +
      (k > 0.35 ? core(0.42, mix("#e2560f", "#ffe07a", (k - 0.35) / 0.65)) : "")
    );
  };

  // ---- the embers that fly, behind her
  let sparks = "";
  if (p.spark > 0.01 && p.spark < 0.99)
    for (const [x, y, drift, high, r, late] of EMBERS) {
      const k = (p.spark - late) / 0.7;
      if (k <= 0 || k >= 1) continue;
      const [ex, ey] = P(x + drift * Math.sin(k * 3.4 + x), y - high * (1 - (1 - k) ** 1.6), -8),
        size = r * (1.15 - 0.6 * k),
        a = Math.min(1, k * 8) * (1 - k ** 3);
      sparks += `<circle cx="${n(ex)}" cy="${n(ey)}" r="${n(size * 3)}" fill="#ff8a24" opacity="${n(a * 0.07)}"/><circle cx="${n(ex)}" cy="${n(ey)}" r="${n(size * 1.9)}" fill="#ff8a24" opacity="${n(a * 0.12)}"/><path d="${shape(
        [0, 1, 2, 3, 4].map((i): V2 => {
          const t = (i / 5) * Math.PI * 2 + x + k * 2;
          return [ex + Math.cos(t) * size, ey + Math.sin(t) * size];
        })
      )}" fill="${k < 0.5 ? "#ffd766" : "#ffa53a"}" opacity="${n(a)}"/>`;
    }

  const ears = [-1, 1]
    .map((d) =>
      roundEar(
        turn,
        d,
        [d * (hatted ? 33.5 : 29), hatted ? -45 : -48.5, -7],
        13,
        8,
        {
          drop: (d < 0 ? p.earL : p.earR) + (hatted ? 14 : 0),
          turned: d < 0 ? p.turnL : p.turnR,
          swing: lag.own[0] * 0.5,
        },
        EAR
      )
    )
    .map((e) => e.svg)
    .join("");

  // ---- the ruff of her cheeks, white and barred
  // what is under her chin hangs behind the things round her neck
  let ruff = "",
    beard = facet(
      [
        P(-34, -4, -5),
        P(34, -4, -5),
        P(21, 9.5, -3),
        P(8, 13.5, -2),
        P(-8, 13.5, -2),
        P(-21, 9.5, -3),
      ],
      CREAM
    );
  for (const d of [-1, 1]) {
    const sw = lag.own[1] * 0.16,
      out = 1 + Math.min(p.ruff, 1.3) * 0.4;
    const lock = (
      a: V3,
      b: V3,
      x: number,
      y: number,
      tones: Tones,
      bar: boolean,
      under = false
    ) => {
      const m = mix3(a, b, 0.5),
        t = P(d * x + sw, y, -8),
        e: V3 = [m[0] + (t[0] - m[0]) * out, m[1] + (t[1] - m[1]) * out, t[2]];
      const two = facet([a, m, e], tones) + facet([m, b, e], tones);
      if (under) beard += two;
      else ruff += two;
      if (bar) {
        const s = [mix3(a, e, 0.34), mix3(b, e, 0.34), mix3(b, e, 0.6), mix3(a, e, 0.56)];
        ruff += stripe(area(s) > 0 ? 1 : -1, s);
      }
    };
    ruff += facet(
      [
        P(d * 39, -30, -9),
        P(d * 43, -14, -8),
        P(d * 37, 5, -7),
        P(d * 22, 11, -5),
        P(d * 14, 5, -5),
      ],
      CREAM
    );
    lock(P(d * 37, -38, -10), P(d * 43, -23, -9), 50, -22, FUR, true);
    lock(P(d * 41, -26, -8), P(d * 41, -9, -7), 53.5, -7, CREAM, true);
    lock(P(d * 41, -14, -7), P(d * 31, 4, -4), 48.5, 9, CREAM, true);
    lock(P(d * 33, -1, -5), P(d * 20, 8, -2), 34.5, 16, CREAM, false, true);
    lock(P(d * 23, 6, -4), P(d * 7, 11, -1), 19, 18.5, CREAM, false, true);
  }

  // ---- the head: orange, white over her eyes and round her mouth, and the stripes on it
  let head = `<path d="${shape(skull)}" fill="${DEEP[1]}" stroke="${DEEP[1]}" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const [d, s] of [
    [-1, L],
    [1, Q],
  ] as const) {
    head +=
      seen(d, [s.K, s.G, s.J], CREAM) +
      seen(d, [T, s.A, s.B, F], FUR) +
      seen(d, [s.A, s.S, s.C, s.B], FUR) +
      seen(d, [s.S, s.K, s.C], DEEP) +
      seen(d, [F, s.B, s.r, R], FUR) +
      seen(d, [s.B, s.C, s.E, s.r], CREAM) +
      seen(d, [s.C, s.K, s.E], FUR) +
      seen(d, [s.K, s.J, s.E], CREAM) +
      seen(d, [s.E, s.J, D, R], CREAM) +
      seen(d, [R, s.r, s.E], FUR);
    const brow: Quad = [T, s.A, s.B, F],
      temple: Quad = [s.A, s.S, s.C, s.B],
      bar = (q: Quad, pts: readonly (readonly [number, number])[]) =>
        stripe(
          d,
          pts.map(([u, v]) => on4(q, u, v))
        );
    // the mark between her ears, two bars on the brow, two at the temple, and three that come in over her cheek
    head +=
      bar(brow, [
        [0, 0],
        [0.16, 0.02],
        [0.3, 0.52],
        [0, 0.98],
      ]) +
      bar(brow, [
        [0.38, 0],
        [0.54, 0],
        [0.72, 0.84],
      ]) +
      bar(brow, [
        [0.72, 0],
        [0.9, 0],
        [1, 0.5],
      ]);
    head +=
      bar(temple, [
        [0.2, 0],
        [0.44, 0],
        [0.42, 0.78],
      ]) +
      bar(temple, [
        [0.66, 0],
        [0.9, 0],
        [0.76, 0.62],
      ]);
    const cheek = (a: number, b: number, far: number, up: number) =>
      stripe(d, [
        mix3(s.K, s.J, a),
        mix3(s.K, s.J, b),
        mix3(mix3(s.K, s.J, (a + b) / 2 - up), s.E, far),
      ]);
    head +=
      stripe(d, [mix3(s.S, s.K, 0.34), mix3(s.S, s.K, 0.62), mix3(s.C, s.K, 0.24)]) +
      stripe(d, [
        mix3(s.C, s.K, 0.98),
        mix3(s.S, s.K, 0.84),
        mix3(mix3(s.C, s.K, 0.4), s.E, 0.24),
      ]) +
      cheek(0.2, 0.42, 0.5, 0.1) +
      cheek(0.6, 0.8, 0.44, 0.08);
  }

  // ---- the eyes: green gold, with a dark corner
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 18, -31, 14.5),
      turned = clamp(Math.cos((p.yaw + d * 24) * RAD) / Math.cos(24 * RAD), 0.2, 1.08),
      rx = 7.2 * p.eyes,
      ry = 7.6 * p.eyes;
    if (p.smile <= 0.5)
      eyes += `<path d="M${n(at[0] - d * (rx + 0.4) * turned)} ${n(at[1] + ry * 0.45)}l${n(-d * 2.8 * turned)} 3.4l${n(d * 4.4 * turned)} -1.2Z" fill="${LINE}"/>`;
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      rx,
      ry,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#fbeedb" : "#ecdabf", d < 0 ? "#fbeedb" : "#ead8bd", "#9c8a1c"],
      glasses ? 0.45 : 1,
      { rim: "#7b6a12", lit: "#d9cf55", open: p.pupil, slit: 1 }
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 29.5, -12, 9);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(6 * turned)}" ry="3.6" fill="#ef6f5f" opacity="${n(p.blush * 0.6)}"/>`;
    }
  }

  // ---- the muzzle: two great pads with their dots, a white chin, and a wide pink nose
  const M = (x: number, y: number, z: number) => {
    const far = (z - 18) / 12;
    return P(x + p.wag * 4 * far, y - p.nose * 3 * far, z);
  };
  const root = ROOT.map(([x, y]) => M(x, y, 18)),
    front = FRONT.map(([x, y]) => M(x, y, 29.5)),
    face = M(0, -10.6, 31.5),
    g = p.grin,
    mid = M(0, -5.8, 30.5),
    low = M(p.wag * 0.4, 1.8 + o, 25),
    end = (d: number): V3 => M(d * (11.2 + g * 1.9), -2.6 - g * 2.9, 24.5),
    a = end(-1),
    b = end(1),
    cx = low[0];
  let muz = `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 9.6)} ${n(low[1] + 5.2)} ${n(cx)} ${n(low[1] + 5.2)}Q${n(cx + 9.6)} ${n(low[1] + 5.2)} ${n(b[0])} ${n(b[1])}Z" fill="#ecdcc2"/>`;
  if (o > 0.4) {
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 9)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + 9)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] - 2)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#5f2320"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="7" ry="${n(o * 0.42)}" fill="#ee918a"/></g>`;
    // two small teeth, and no more
    if (o > 5)
      for (const d of [-1, 1]) {
        const q = M(d * 6, -2.6, 28),
          k = Math.min(1, (o - 5) / 4);
        muz += `<path d="M${n(q[0] - 1.5)} ${n(q[1])}h3l-1.5 ${n(3.8 * k)}Z" fill="#fffaf0"/>`;
      }
  }
  if (p.tongue > 0.03) {
    const k = clamp(p.tongue),
      y0 = mid[1] + 1.4 + o * 0.4,
      ty = low[1] + 4.8 * k;
    muz += `<path d="M${n(cx - 4.2)} ${n(y0)}C${n(cx - 5)} ${n(ty)} ${n(cx - 3.4)} ${n(ty + 1.7)} ${n(cx)} ${n(ty + 1.7)}C${n(cx + 3.4)} ${n(ty + 1.7)} ${n(cx + 5)} ${n(ty)} ${n(cx + 4.2)} ${n(y0)}Z" fill="#ee8f8b" stroke="#c96a68" stroke-width=".8"/>`;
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
      m = M(d * 5.6, -1.6 + g * 0.6, 29);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>`;
    for (const [x, y] of [
      [8.6, -10],
      [12.2, -8.8],
      [10, -6.8],
    ] as const) {
      const q = M(d * x, y, 26.5);
      if (d * (q[0] - mid[0]) > 2)
        muz += `<circle cx="${n(q[0])}" cy="${n(q[1])}" r=".9" fill="${LINE}" opacity=".75"/>`;
    }
  }
  const rim = [
      [-7.4, -18.4],
      [0, -20],
      [7.4, -18.4],
      [4, -12.8],
      [0, -11.2],
      [-4, -12.8],
    ].map(([x, y]) => M(x, y, 30.5)),
    tip = M(0, -16.6, 34),
    foot = M(0, -11.2, 31.5);
  muz +=
    `<path d="M${n(foot[0])} ${n(foot[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LINE}" stroke-width="1.6"/>` +
    rim.map((v, i) => facet([v, rim[(i + 1) % 6], tip], NOSE)).join("");
  const wet = M(-2.2, -18, 33);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="2" ry=".9" fill="#fff" opacity=".65" transform="rotate(-10 ${n(wet[0])} ${n(wet[1])})"/>`;

  // ---- what she wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -54.5, -5], tip: 9, lean: -4, wide: 0.92, brim: 33 },
      eyes: {
        x: 18,
        y: [-31, -31],
        z: 20.5,
        r: 11,
        bend: 0.42,
        arm: [
          [29, -2, 14],
          [35.4, -3.6, 5],
          [40, -5, -5],
          [42, -5, -13],
        ],
        bridge: [
          [6.8, -2.4, 24.5],
          [2.8, -4.6, 25.5],
        ],
      },
      neck: { wide: 31, deep: 23, y: 15 },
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
      sparks +
      ht.behind +
      ears +
      ruff +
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
      head: planeOf(turn, 2),
      eyes: planeOf(turn, 18),
      side: planeOf(turn, 4),
      neck: planeOf(neck, 14),
    },
  };
}

export const TIGER: Animal<TigerPose> = {
  rest: REST,
  acts: TIGER_ACTS,
  still: { spark: 0 },
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.05 - by.yaw * 0.05 - by.x * 0.06, stiff: 210, calm: 11 },
    { push: (by: Held) => -by.yaw * 0.08 - by.x * 0.14 - by.roll * 0.1, stiff: 95, calm: 6.5 },
  ],
  // the fire in the grate and the fire in her stripes come up together
  blowing: (b) => ({
    pitch: 6 * b.inhale - 9 * b.breath - 4 * b.worried,
    y: 4 * b.breath - 3 * b.inhale,
    glow: 0.5 * b.breath + 0.8 * b.glad,
    nose: 0.3 * b.inhale,
    earL: 14 + 18 * b.breath + 30 * b.worried - 12 * b.startled,
    earR: 14 + 18 * b.breath + 30 * b.worried - 12 * b.startled,
    turnL: 12 + 30 * b.worried,
    turnR: 12 + 30 * b.worried,
    pupil: 0.68 + 0.3 * b.startled + 0.2 * b.worried - 0.2 * b.breath,
    ruff: 0.25 * b.inhale + 0.9 * b.startled,
    mouth: 0.18 * b.breath + 0.4 * b.startled + 0.25 * b.glad,
    grin: 0.8 - 1.2 * b.worried - 0.9 * b.breath + 0.6 * b.glad,
    lidL: Math.max(b.blink, 0.14 * b.breath),
    lidR: Math.max(b.blink, 0.14 * b.breath),
    lean: 0.3 + 1.5 * b.worried + 1.6 * b.breath,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.16 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.4 + 0.5 * b.glad,
  }),
};
