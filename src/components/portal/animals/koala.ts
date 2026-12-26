// The koala, drawn from a pose. Its own anatomy: a broad soft head, great round ears with long white fur spilling out of them, a
// tall leather nose, small brown eyes, and a white chin that chews. It is never in a hurry. It climbs one hold at a time, it
// thinks with a leaf in its mouth, and it can fall asleep in the middle of one.
import { roundEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
import { KOALA_ACTS } from "./koalaActs";
import {
  RAD,
  clamp,
  facet,
  hull,
  n,
  planeOf,
  shape,
  turning,
  type Tones,
  type V2,
  type V3,
} from "./solid";

export type KoalaPose = Held & {
  /** Each ear: degrees it hangs lower, and how far it is turned to the side. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  /** The long fur of its ears standing out, and the wind in it. */
  fluff: number;
  wind: number;
  /** A leaf in its mouth, 0 none to 1 whole; its jaw to a side as it chews. */
  leaf: number;
  chew: number;
  nose: number;
  mouth: number;
  grin: number;
  lookX: number;
  lookY: number;
  lean: number;
  low: number;
  eyes: number;
  blush: number;
};
const REST: KoalaPose = {
  x: 0,
  y: 0,
  roll: 0,
  yaw: 0,
  pitch: 0,
  size: 1,
  sx: 1,
  sy: 1,
  lidL: 0.08,
  lidR: 0.08,
  smile: 0,
  well: 0,
  earL: 0,
  earR: 0,
  turnL: 4,
  turnR: 4,
  fluff: 0,
  wind: 0,
  leaf: 0,
  chew: 0,
  nose: 0,
  mouth: 0,
  grin: 1,
  lookX: 0,
  lookY: 0,
  lean: 0.6,
  low: 0,
  eyes: 1,
  blush: 0.5,
};

const FUR: Tones = ["#77737a", "#aaa6ad", "#d4d0d6"],
  DEEP: Tones = ["#5e5a62", "#8b878f", "#b0acb3"],
  WHITE: Tones = ["#c9c5c7", "#f3f0ef", "#ffffff"],
  NOSE: Tones = ["#191416", "#38302f", "#6d6260"],
  LEAF: Tones = ["#3f6b46", "#6c9c66", "#a3c78c"];
const EAR = { fur: FUR, inner: ["#b9a3a5", "#e6d3d2", "#f8ecea"] as Tones, back: DEEP };
const SOFT: Tones = ["#b9b1b5", "#dfd9da", "#f3efee"];
const LINE = "#3b3334",
  NONE: Worn = { behind: "", front: "", shade: "" },
  R = 17;
const ROOT = [
    [-5, -13],
    [5, -13],
    [13, -8.5],
    [10.5, -0.5],
    [0, 3.2],
    [-10.5, -0.5],
    [-13, -8.5],
  ] as const,
  FRONT = [
    [-4, -11],
    [4, -11],
    [9, -7.6],
    [7, -3],
    [0, -1.8],
    [-7, -3],
    [-9, -7.6],
  ] as const;
/** The fur in its ears: which way each lock points (0 outward, 90 down), and how long it is. */
const LOCKS = [
  [-58, 16.5],
  [142, 17],
  [-24, 19.5],
  [112, 20.5],
  [8, 21.5],
  [78, 22.5],
  [42, 23],
] as const;
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);

function draw(p: KoalaPose, lag: Lag, worn: Solids, id: string, { head: hatted }: Has = {}): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    o = clamp(p.mouth) * 11,
    c = p.chew;
  const T = P(0, -58, -5),
    F = P(0, -46, 14),
    D = P(c * 1.2, 10 + o * 0.6, 9),
    B = P(0, -24, 20);
  const side = (d: number) => ({
    A: P(d * 21, -55, -5),
    S: P(d * 36, -41, -5),
    U: P(d * 15, -43, 14),
    E: P(d * 18, -24, 17),
    K: P(d * 41, -19, -1),
    J: P(d * 28 + c * 0.8, 1.5 + o * 0.3, 5),
    H: P(d * 34, -40, -26),
    G: P(d * 31, -5, -22),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, ...[L, Q].flatMap((s) => [s.A, s.S, s.K, s.J, s.H, s.G])]);
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");

  // ---- ears, with their long white fur
  const ears = [-1, 1].map((d) => {
    const at: V3 = [d * 29.5, hatted ? -37 : -41, -8],
      drop = 42 + (d < 0 ? p.earL : p.earR) + (hatted ? 8 : 0) + lag.own[0] * 0.45 * d,
      turned = d < 0 ? p.turnL : p.turnR,
      a = drop * RAD,
      t = turned * RAD;
    const ear = roundEar(turn, d, at, R, 12.4, { drop, turned }, EAR);
    const E = (x: number, y: number, z: number): V3 => {
      const u = x * Math.cos(t) - z * Math.sin(t),
        w = z * Math.cos(t) + x * Math.sin(t),
        v = y - R * 0.62;
      return turn([
        at[0] + d * (u * Math.cos(a) - v * Math.sin(a)),
        at[1] + v * Math.cos(a) + u * Math.sin(a),
        at[2] + w,
      ]);
    };
    let fur = "";
    if (Math.cos((p.yaw * -d + turned) * RAD) > 0.1)
      for (const [deg, long] of LOCKS) {
        const g = (deg - (drop - 42) * 0.7 - 30) * RAD,
          k = long * (1 + 0.24 * Math.min(p.fluff, 1.3)),
          sw = lag.own[1] * 0.16 * d + p.wind * 3 * d,
          q = (r: number, off: number, z: number) =>
            E(Math.cos(g + off) * r, Math.sin(g + off) * r, z);
        const tip0 = q(k, 0, 2),
          tip: V3 = [tip0[0] + sw, tip0[1] + Math.abs(sw) * 0.15, tip0[2]],
          m = q(k * 0.6, 0, 3.6),
          l = q(k * 0.62, -0.34, 2.4),
          r = q(k * 0.62, 0.34, 2.4),
          foot = q(3, 0, 2);
        fur +=
          facet([foot, l, m], WHITE) +
          facet([foot, m, r], SOFT) +
          facet([l, tip, m], WHITE) +
          facet([m, tip, r], SOFT);
      }
    return ear.svg + fur;
  });

  // ---- the soft fur at its cheeks, and the head
  // what is under its chin hangs behind the things round its neck
  let fur = "",
    beard = "";
  for (const d of [-1, 1]) {
    const lock = (a: V3, b: V3, x: number, y: number, tones: Tones, under = false) => {
      const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        e = P(d * x + lag.own[1] * 0.1, y, -5),
        out = 1 + 0.4 * p.fluff,
        tip: V3 = [m[0] + (e[0] - m[0]) * out, m[1] + (e[1] - m[1]) * out, e[2]];
      const two = facet([a, m, tip], tones) + facet([m, b, tip], tones);
      if (under) beard += two;
      else fur += two;
    };
    lock(P(d * 40, -23, -4), P(d * 35, -8, -2), 46, -9, FUR);
    lock(P(d * 38, -13, -2), P(d * 26, 3, 1), 40, 5, DEEP);
    lock(P(d * 30, -1, 1), P(d * 12, 8, 3), 25, 14, WHITE, true);
  }
  const tuft = hatted
    ? ""
    : facet([P(-6, -56.5, 0), P(-1.4, -64.5 - p.fluff * 4, 2), P(2, -55, 5)], FUR) +
      facet([P(0, -56, 4), P(5, -63 - p.fluff * 4, 2), P(8, -55.5, 0)], FUR);
  let head = `<path d="${shape(skull)}" fill="${DEEP[1]}" stroke="${DEEP[1]}" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const [d, s] of [
    [-1, L],
    [1, Q],
  ] as const)
    head +=
      seen(d, [T, s.A, s.U, F], FUR) +
      seen(d, [s.A, s.S, s.U], FUR) +
      seen(d, [s.S, s.K, s.E, s.U], FUR) +
      seen(d, [F, s.U, s.E, B], FUR) +
      seen(d, [s.K, s.J, s.E], FUR) +
      seen(d, [s.E, s.J, D, B], WHITE) +
      seen(d, [s.K, s.G, s.J], DEEP);

  // ---- the eyes: small, brown, a little sleepy
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 19, -29.5, 15.5),
      turned = clamp(Math.cos((p.yaw + d * 24) * RAD) / Math.cos(24 * RAD), 0.2, 1.08);
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      6 * p.eyes,
      6.6 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#cbc7cd" : "#b5b1b8", d < 0 ? "#cbc7cd" : "#b5b1b8", "#9a5a24"],
      0,
      { rim: "#6d3f1a", lit: "#b87438", open: 0.85, slit: 0.5 }
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 30, -13.5, 8);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(6.4 * turned)}" ry="3.8" fill="#f59a94" opacity="${n(p.blush * 0.55)}"/>`;
    }
  }

  // ---- the white muzzle and its mouth
  const M = (x: number, y: number, z: number) => {
    const far = (z - 17) / 10;
    return P(x + c * 1.6 * far, y - p.nose * 1.2 * far, z);
  };
  const root = ROOT.map(([x, y]) => M(x, y, 17)),
    front = FRONT.map(([x, y]) => M(x, y, 25)),
    g = p.grin,
    mid = M(c * 0.5, -3.2, 26.4),
    low = M(c * 3.4, 2.6 + o, 21),
    end = (d: number): V3 => M(d * (9 + g * 1.6) + c * 0.8, -0.8 - g * 2.8, 21.5),
    a = end(-1),
    b = end(1),
    cx = low[0];
  let muz = `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 8.4)} ${n(low[1] + 4.6)} ${n(cx)} ${n(low[1] + 4.6)}Q${n(cx + 8.4)} ${n(low[1] + 4.6)} ${n(b[0])} ${n(b[1])}Z" fill="#dedadb"/>`;
  if (o > 0.4)
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 7.6)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + 7.6)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] - 2)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#5a2424"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="6" ry="${n(o * 0.42)}" fill="#ee918a"/></g>`;
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7,
      f = [root[i], root[j], front[j], front[i]];
    if (area(f) > 0) muz += facet(f, WHITE);
  }
  const face = M(0, -7, 26.6);
  for (let i = 0; i < 7; i++) {
    const f = [front[i], front[(i + 1) % 7], face];
    if (area(f) > 0) muz += facet(f, WHITE);
  }
  for (const d of [-1, 1]) {
    const e = end(d),
      m = M(d * 4.8 + c * 0.6, 0.6 + g * 0.6, 25);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>`;
  }

  // ---- the leaf it is eating: long and narrow, as gum leaves are, shorter with every bite
  let leaf = "";
  if (p.leaf > 0.04)
    for (const [w, l, z] of [
      [26, 27, 25],
      [58, 22, 26],
    ] as const) {
      const k = l * Math.min(p.leaf, 1),
        r = (w + c * 7 + lag.own[1] * 0.5) * RAD,
        s = M(2.4 + c, -1.4 + o * 0.35, z),
        dx = Math.cos(r),
        dy = Math.sin(r),
        at = (u: number, v: number): V3 => [s[0] + dx * u - dy * v, s[1] + dy * u + dx * v, s[2]];
      const lit0 = at(0, 0),
        top = [at(k * 0.3, -3.1), at(k * 0.65, -2.7)],
        end0 = at(k, 0.4),
        under = [at(k * 0.65, 2.7), at(k * 0.3, 3)];
      leaf += `<path d="${shape([lit0, ...top, end0])}" fill="${LEAF[2]}"/><path d="${shape([lit0, end0, ...under])}" fill="${LEAF[1]}"/><path d="M${n(lit0[0])} ${n(lit0[1])}L${n(end0[0])} ${n(end0[1])}" stroke="${LEAF[0]}" stroke-width=".9"/>`;
    }

  // ---- the nose: a tall oval of leather that stands out
  const N = (x: number, y: number, z: number) => M(x, y, z),
    ring = Array.from({ length: 10 }, (_, i) => {
      const q = ((i + 0.5) / 10) * 360 * RAD,
        y = Math.sin(q);
      return N(Math.cos(q) * (8 + y * 1.1), -17.4 + y * 12, 25.4);
    }),
    dome = Array.from({ length: 10 }, (_, i) => {
      const q = ((i + 0.5) / 10) * 360 * RAD,
        y = Math.sin(q);
      return N(Math.cos(q) * (4.8 + y * 0.8), -17.8 + y * 7.6, 31);
    }),
    tip = N(0, -17, 32.4);
  let nose = `<path d="${shape(hull(ring).map(([x, y]) => [x + 0.6, y + 1.8] as V2))}" fill="#3a3236" opacity=".22"/>`;
  for (let i = 0; i < 10; i++) {
    const j = (i + 1) % 10,
      f = [ring[i], ring[j], dome[j], dome[i]];
    if (area(f) > 0) nose += facet(f, NOSE);
    const e = [dome[i], dome[j], tip];
    if (area(e) > 0) nose += facet(e, NOSE);
  }
  for (const d of [-1, 1]) {
    const q = N(d * 3.7, -8.8, 29);
    nose += `<ellipse cx="${n(q[0])}" cy="${n(q[1])}" rx="1.7" ry="1.2" fill="#0c0809"/>`;
  }
  const wet = N(-2.4, -24, 31);
  nose += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="1.7" ry="3" fill="#fff" opacity=".42" transform="rotate(14 ${n(wet[0])} ${n(wet[1])})"/>`;

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -55, -4], tip: 9, lean: -4, wide: 0.9, brim: 33 },
      eyes: {
        x: 19,
        y: [-29.5, -29.5],
        z: 22,
        r: 11,
        bend: 0.4,
        arm: [
          [29.6, -2, 15],
          [35, -3.4, 6],
          [39.5, -5, -4],
          [41, -5, -13],
        ],
        bridge: [
          [8, -2.8, 28],
          [3.4, -5, 33],
        ],
      },
      neck: { wide: 31, deep: 23, y: 13.5 },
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
      ears.join("") +
      fur +
      tuft +
      head +
      inside(blush) +
      inside(gl.shade) +
      eyes +
      muz +
      leaf +
      nose +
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

export const KOALA: Animal<KoalaPose> = {
  rest: REST,
  acts: KOALA_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.07 - by.yaw * 0.05 - by.x * 0.08, stiff: 110, calm: 7 },
    { push: (by: Held) => -by.yaw * 0.12 - by.x * 0.22 - by.roll * 0.16, stiff: 70, calm: 5 },
  ],
  // it takes its time over the breath, and one is enough
  blowing: (b) => ({
    pitch: 6 * b.inhale - 8 * b.breath - 4 * b.worried,
    y: 4 * b.breath - 3 * b.inhale,
    nose: 0.8 * b.inhale,
    fluff: 0.5 * b.inhale + 1 * b.startled,
    earL: 22 * b.breath + 26 * b.worried - 12 * b.startled,
    earR: 22 * b.breath + 26 * b.worried - 12 * b.startled,
    mouth: 0.22 * b.breath + 0.5 * b.startled + 0.35 * b.glad,
    grin: 0.8 - 1.2 * b.worried - 1.1 * b.breath + 0.7 * b.glad,
    lidL: Math.max(b.blink, 0.08, 0.16 * b.breath),
    lidR: Math.max(b.blink, 0.08, 0.16 * b.breath),
    lean: 0.6 + 1.4 * b.worried + 1.4 * b.breath,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.2 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.5 + 0.5 * b.glad,
  }),
};
