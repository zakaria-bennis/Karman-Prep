// The stag, drawn from a pose: the deer grown up. Its own anatomy: a crown of antlers with six points on each side and ivory
// tips, a dark brow, a long broad muzzle, a shaggy mane that swings a beat behind it, and breath that shows in the cold. It is
// slow and heavy where the deer is quick. A hat sits between the antlers, never over them.
import { antler, type AntlerLook } from "./antler";
import { leafEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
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
import { STAG_ACTS } from "./stagActs";

export type StagPose = Held & {
  /** Each ear: degrees it droops from where it stands, and turned on its stalk. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  /** The nose, up is more; its nostrils; its breath in the cold, from 0, not yet let go, to 1, far off and gone. */
  nose: number;
  puff: number;
  mist: number;
  fluff: number;
  mouth: number;
  grin: number;
  lookX: number;
  lookY: number;
  lean: number;
  low: number;
  eyes: number;
  blush: number;
};
const REST: StagPose = {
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
  earL: 0,
  earR: 0,
  turnL: 0,
  turnR: 0,
  nose: 0,
  puff: 0,
  mist: 0,
  fluff: 0,
  mouth: 0,
  grin: 0.6,
  lookX: 0,
  lookY: 0,
  lean: 0.4,
  low: 0,
  eyes: 1,
  blush: 0.4,
};

/** It is drawn a little smaller than the others, so that all of its crown has room. */
const SCALE = 0.89;
const FUR: Tones = ["#6e3c1e", "#a86237", "#cf8a57"],
  BROW: Tones = ["#4c2915", "#784526", "#9c613a"],
  CREAM: Tones = ["#b99c7a", "#ead6b8", "#fff4e0"],
  MANE: Tones = ["#4d2d1a", "#74492b", "#996843"],
  UNDER: Tones = ["#321c10", "#4c2d1b", "#654027"],
  OVER: Tones = ["#7a5133", "#a47249", "#c89765"],
  NOSE: Tones = ["#140d09", "#33241a", "#6b5342"],
  HORN: Tones = ["#4b3421", "#81603c", "#bd986b"],
  TIP: Tones = ["#b9a27e", "#ecdec0", "#fffaf0"];
const EAR = { fur: FUR, inner: ["#b07a62", "#e2b49b", "#fbdccb"] as Tones, tip: BROW, back: BROW };
const LIP = "#4a2f1c",
  NONE: Worn = { behind: "", front: "", shade: "" };
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
/** One antler: the beam sweeps out and closes over the head, with a brow tine, two on the way, and three at the crown. */
const CROWN: AntlerLook = {
  horn: HORN,
  tip: TIP,
  foot: [12, -53, -6],
  ring: 1.2,
  spread: 1.08,
  tines: [
    [
      [0, 0, 0, 4.5],
      [7, -10, -3, 3.8],
      [17, -20, -5, 3.4],
      [24, -32, -4, 3],
      [24.5, -44, 0, 2.5],
      [19, -54, 4, 0.5],
    ],
    [
      [2, -4, 0, 2.9],
      [3, -12, 8, 2.1],
      [0.5, -20, 14, 0.4],
    ],
    [
      [9, -12.5, -3, 2.6],
      [20, -14.5, 3, 1.9],
      [28, -20.5, 7, 0.4],
    ],
    [
      [18, -22, -5, 2.6],
      [29, -27, -3, 1.9],
      [35, -35.5, 0, 0.4],
    ],
    [
      [24, -38, -2.6, 2.3],
      [32, -45, -3, 1.6],
      [34, -54, -2, 0.4],
    ],
    [
      [24.6, -42, -1, 2.1],
      [15.5, -45, 4, 1.3],
      [10, -51, 7, 0.4],
    ],
  ],
};
/** The parts of a cloud of breath: where each goes, how large it is, and when it starts after the first. */
const CLOUD = [
  [14, 9, 5.4, 0],
  [21, 10, 7, 0.07],
  [28, 7.5, 7.6, 0.14],
  [34, 3, 6, 0.21],
] as const;

function draw(p: StagPose, lag: Lag, worn: Solids, id: string, { head: hatted }: Has = {}): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    jaw = p.mouth * 6,
    up = p.nose * 1.8;
  // ---- the points of the head
  const T = P(0, -58.5, -6),
    D = P(0, 14 + jaw, 13),
    C = P(0, -46, 14.5),
    R = P(0, -18 - up * 0.5, 27),
    NN = P(0, -3 - up * 0.6, 30);
  const side = (d: number) => ({
    A: P(d * 20, -54.5, -4),
    S: P(d * 32.5, -37, -6),
    E: P(d * 26.5, -23, 8),
    B: P(d * 11.5, -43, 14),
    J: P(d * 22, 0 + jaw * 0.4, 1),
    M: P(d * 12.4, -12 - up * 0.4, 23),
    K: P(d * 14, 7 + jaw * 0.8, 14),
    r: P(d * 6.4, -18 - up * 0.5, 26),
    c: P(d * 6.8, -44.5, 14.4),
    H: P(d * 25, -45, -28),
    G: P(d * 21, -8, -22),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, L.A, L.S, L.J, L.K, L.H, L.G, Q.A, Q.S, Q.J, Q.K, Q.H, Q.G]);

  const wideBy = hatted ? 5.5 : 0,
    horns = (p.yaw > 0 ? [1, -1] : [-1, 1]).map((d) => antler(P, d, CROWN, wideBy, id)).join("");
  const ears = [-1, 1]
    .map(
      (d) =>
        leafEar(
          turn,
          d,
          [d * 27, -42.5, -8],
          30,
          [4.4, 7.8, 9.2, 7, 0.4],
          {
            out: 78 + (d < 0 ? p.earL : p.earR),
            turned: d < 0 ? p.turnL : p.turnR,
            fold: 0,
            swing: lag.own[0],
          },
          EAR
        ).svg
    )
    .join("");

  // ---- the mane: long locks behind the jaw, each a beat late
  let mane = "";
  for (const d of [-1, 1]) {
    const sw = lag.own[1],
      out = 1 + Math.min(p.fluff, 1.3) * 0.34,
      lock = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        x: number,
        y: number,
        k: number,
        tones: Tones
      ) => {
        const a = P(d * x0, y0, -7),
          b = P(d * x1, y1, -7),
          m = P((d * (x0 + x1)) / 2, (y0 + y1) / 2, 2),
          t = P(d * x + sw * 0.3 * k, y, -8),
          e: V3 = [m[0] + (t[0] - m[0]) * out, m[1] + (t[1] - m[1]) * out, t[2]];
        mane += facet([a, m, e], tones) + facet([m, b, e], tones);
      };
    // the dark ones underneath, the middle ones, and the lit ones on top
    mane += facet(
      [P(d * 27, -22, -9), P(d * 31, -2, -9), P(d * 20, 17, -9), P(0, 19, -9), P(0, -4, -9)],
      UNDER
    );
    lock(9, 11, -2, 13, 3, 32, 1, UNDER);
    lock(20, 9, 8, 14, 15, 32.5, 1, UNDER);
    lock(28, 0, 17, 12, 27, 26.5, 0.9, UNDER);
    lock(31, -10, 26, 5, 36, 15, 0.7, UNDER);
    lock(30, -24, 30, -7, 38.5, -3, 0.4, UNDER);
    lock(14, 9, 3, 13, 8.5, 28, 0.9, MANE);
    lock(24, 3, 13, 11, 21, 26, 0.9, MANE);
    lock(30, -7, 22, 6, 31, 17, 0.7, MANE);
    lock(31, -18, 27, -2, 37.5, 5, 0.5, MANE);
    lock(19, 5, 10, 11, 14.5, 22, 0.8, OVER);
    lock(27, -5, 19, 7, 25.5, 16, 0.7, OVER);
    lock(30, -16, 26, -2, 33.5, 5.5, 0.5, OVER);
    lock(29, -28, 29, -13, 36, -10, 0.3, OVER);
  }

  // ---- the head: a dark brow that runs down its nose, red cheeks, a pale muzzle
  let head = `<path d="${shape(skull)}" fill="#70401f" stroke="#70401f" stroke-width=".3" stroke-linejoin="round"/>`;
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");
  for (const [d, q] of [
    [-1, L],
    [1, Q],
  ] as const) {
    head +=
      seen(d, [T, q.A, q.B, C], BROW) +
      seen(d, [q.A, q.S, q.E, q.B], FUR) +
      seen(d, [q.S, q.J, q.E], FUR) +
      seen(d, [q.J, q.K, q.M, q.E], FUR) +
      seen(d, [q.B, q.E, q.M], FUR) +
      seen(d, [q.c, q.B, q.M, q.r], FUR) +
      seen(d, [C, q.c, q.r, R], BROW);
    head +=
      seen(d, [q.J, q.K, P(d * 17.5, -3, 11)], CREAM) +
      seen(d, [q.M, q.K, NN], CREAM) +
      seen(d, [q.K, D, NN], CREAM) +
      seen(d, [R, q.M, NN], CREAM);
    // the curls between its antlers
    const tuft = (x: number, y: number, a: number, b: number) =>
      seen(d, [P(d * a, -55, 6), P(d * b, -55.5, 5), P(d * x + lag.own[1] * 0.08, y, 14)], OVER);
    head += tuft(9.6, -46.5, 5.5, 13) + tuft(3.4, -43.5, -1, 8);
  }

  // ---- the eyes: deep brown and gold, under a brow
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 18.4, -29.5, 12),
      turned = clamp(Math.cos((p.yaw + d * 30) * RAD) / Math.cos(30 * RAD), 0.2, 1.1);
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      6.8 * p.eyes,
      7.5 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#b87345" : "#96562f", d < 0 ? "#d29361" : "#ad6a3e", "#8a4f1c"],
      0,
      { rim: "#4d2710", lit: "#b06a24", open: 0.72, slit: 1 }
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 23, -13.5, 9);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(5.2 * turned)}" ry="3.1" fill="#f0705c" opacity="${n(p.blush * 0.55)}"/>`;
    }
  }

  // ---- the nose and the mouth
  const o = clamp(p.mouth) * 11,
    g = p.grin,
    lipY = 4 - up * 0.3;
  let muz = "";
  const end = (d: number): V3 => P(d * (9.4 + g * 1.5), lipY + 1.8 - g * 2.8, 21),
    mid = P(0, lipY, 28);
  if (o > 0.4) {
    const a = end(-1),
      b = end(1),
      c = P(0, lipY + o + 1.4, 21);
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(c[0] - 7.6)} ${n(c[1])} ${n(c[0])} ${n(c[1])}Q${n(c[0] + 7.6)} ${n(c[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] + 0.6)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 7)}H${n(b[0] + 3)}V${n(c[1] + 3)}H${n(a[0] - 3)}Z" fill="#5f2424"/><ellipse cx="${n(c[0])}" cy="${n(c[1])}" rx="6" ry="${n(o * 0.38)}" fill="#ea8a85"/></g>`;
  }
  for (const d of [-1, 1]) {
    const e = end(d),
      m = P(d * 5.2, lipY + 2.3 + g * 0.5, 26.5);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LIP}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
  const wide = 1.1 + p.puff * 0.16,
    nose = (x: number, y: number, z: number) => P(x * wide, y - up, z);
  const n1 = nose(-7.6, -11, 27),
    n2 = nose(7.6, -11, 27),
    n3 = nose(-6.6, -5, 29),
    n4 = nose(6.6, -5, 29),
    n5 = nose(0, -1.2, 30.4),
    n6 = nose(0, -7.4, 32.4),
    n7 = nose(0, -12.6, 28);
  muz +=
    `<path d="M${n(n5[0])} ${n(n5[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LIP}" stroke-width="1.7"/>` +
    [
      [n1, n7, n6],
      [n7, n2, n6],
      [n2, n4, n6],
      [n4, n5, n6],
      [n5, n3, n6],
      [n3, n1, n6],
    ]
      .map((f) => facet(f, NOSE))
      .join("");
  for (const d of [-1, 1]) {
    const h = nose(d * 4, -5.6, 31);
    muz += `<ellipse cx="${n(h[0])}" cy="${n(h[1])}" rx="${n(1.6 + p.puff * 0.7)}" ry="${n(1.2 + p.puff * 0.8)}" fill="#0b0705"/>`;
  }
  const wet = nose(-2.6, -9.6, 30.4);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="2.6" ry="1" fill="#fff" opacity=".7" transform="rotate(-10 ${n(wet[0])} ${n(wet[1])})"/>`;

  // ---- its breath: it drifts out to both sides from behind its muzzle, wider and thinner as it goes
  let mist = "";
  if (p.mist > 0.01 && p.mist < 0.99)
    for (const d of [-1, 1])
      for (const [cx, cy, r, late] of CLOUD) {
        const k = clamp((p.mist - late) / 0.72);
        if (k <= 0 || k >= 1) continue;
        const [hx, hy] = P(d * 5, -4, 33),
          far = 0.85 + k * 0.75,
          size = r * (0.5 + k * 1.1),
          x = hx + d * cx * far,
          y = hy + cy * far - 11 * k * k;
        mist += `<path d="${shape(
          [0, 1, 2, 3, 4, 5, 6].map((i): V2 => {
            const a = (i / 7) * Math.PI * 2 + late * 9 + k * 0.5;
            return [x + Math.cos(a) * size * 1.15, y + Math.sin(a) * size * 0.86];
          })
        )}" fill="#eef6ff" opacity="${n(0.42 * Math.sin(Math.PI * k ** 0.8))}"/>`;
      }

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -56, -3], tip: 9, lean: -3, wide: 0.74, brim: 28 },
      eyes: {
        x: 18.2,
        y: [-29.5, -29.5],
        z: 19,
        r: 11.2,
        bend: 0.5,
        arm: [
          [29, -2.6, 11.6],
          [32.6, -4, 3],
          [34.6, -5.6, -7],
          [35, -5, -15],
        ],
        bridge: [
          [7.4, -2.4, 24],
          [2.8, -5, 26],
        ],
      },
      neck: { wide: 28, deep: 21, y: 19 },
    };
  const on = { turn, neck, yaw: p.yaw, lag, id, fit },
    h = worn.head?.(on) ?? NONE,
    gl = worn.eyes?.(on) ?? NONE,
    sc = worn.neck?.(on) ?? NONE;
  const place = (roll: number, k = 1, middle = 0) =>
    `translate(${n(p.x)} ${n(p.y)}) rotate(${n(roll)} 0 ${middle}) translate(0 9) scale(${n(SCALE * p.size * (1 + (p.sx - 1) * k))} ${n(SCALE * p.size * (1 + (p.sy - 1) * k))}) translate(0 -9)`;
  const chin = shape(
      hull([L.S, L.J, L.K, D, Q.K, Q.J, Q.S, T]).map(([x, y]) => [x * 1.03, y + 4.2] as V2)
    ),
    inside = (svg: string) => svg && `<g clip-path="url(#${id}skull)">${svg}</g>`;
  return {
    neckAt: place(p.roll * 0.3, 0.3, 6),
    neck: sc.behind.replace(
      "<!--chin-->",
      `<g clip-path="url(#${id}wool)"><path d="${chin}" fill="#0d2c55" opacity=".4"/></g>`
    ),
    mane,
    chin,
    headAt: place(p.roll),
    skull: shape(skull),
    body:
      h.behind +
      horns +
      ears +
      mist +
      head +
      inside(blush) +
      inside(gl.shade) +
      eyes +
      muz +
      inside(h.shade),
    over: "",
    eyes: gl.front,
    hat: h.front,
    plane: {
      head: planeOf(turn, 5),
      eyes: planeOf(turn, 17),
      side: planeOf(turn, 3),
      neck: planeOf(neck, 13),
    },
  };
}

export const STAG: Animal<StagPose> = {
  rest: REST,
  acts: STAG_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.05 - by.yaw * 0.05 - by.x * 0.06, stiff: 150, calm: 10 },
    { push: (by: Held) => -by.roll * 0.3 - by.yaw * 0.22 - by.x * 0.34, stiff: 58, calm: 5 },
  ],
  // one long breath, and it shows
  blowing: (b) => ({
    nose: 0.7 * b.inhale,
    puff: 1.5 * b.inhale + 0.8 * b.breath,
    pitch: 7 * b.inhale - 12 * b.breath - 5 * b.worried,
    y: 4 * b.breath - 2 * b.inhale,
    mist: 0.45 * b.breath,
    fluff: 0.7 * b.inhale + 0.6 * b.startled,
    earL: 16 * b.breath + 22 * b.worried - 24 * b.startled,
    earR: 16 * b.breath + 22 * b.worried - 24 * b.startled,
    turnL: 36 * b.breath,
    turnR: 36 * b.breath,
    mouth: 0.22 * b.breath + 0.5 * b.startled + 0.25 * b.glad,
    grin: 0.6 - 1 * b.worried - 0.9 * b.breath + 0.6 * b.glad,
    lidL: Math.max(b.blink, 0.14 * b.breath),
    lidR: Math.max(b.blink, 0.14 * b.breath),
    lean: 0.4 + 1.6 * b.worried + 1.2 * b.breath,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.15 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.4 + 0.5 * b.glad,
  }),
};
