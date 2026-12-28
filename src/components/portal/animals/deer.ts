// The deer, drawn from a pose. Its own anatomy: antlers with real thickness, ears like leaves that each listen their own way,
// long lashes, a narrow face that ends in a broad wet nose, and a jaw that chews sideways. It bows, it freezes, it licks its
// nose, and it shows its crown when it is proud. A hat sits between the antlers, never over them.
import { leafEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Held, Lag, Solids, Worn } from "./kinds";
import { DEER_ACTS } from "./deerActs";
import {
  RAD,
  clamp,
  facet,
  flat,
  hull,
  n,
  planeOf,
  shape,
  turning,
  type Tones,
  type V2,
  type V3,
} from "./solid";

export type DeerPose = Held & {
  /** Each ear: degrees it droops from where it stands, turned on its stalk, folded 0 to 1. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  foldL: number;
  foldR: number;
  /** The nose, up is more; its nostrils, wide is more; the jaw to a side; the tongue over the nose, 0 to 1. */
  nose: number;
  puff: number;
  chew: number;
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
const REST: DeerPose = {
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
  foldL: 0,
  foldR: 0,
  nose: 0,
  puff: 0,
  chew: 0,
  tongue: 0,
  mouth: 0,
  grin: 0.5,
  lookX: 0,
  lookY: 0,
  lean: 0,
  low: 0,
  eyes: 1,
  blush: 0.5,
};

const FUR: Tones = ["#8a5a32", "#c58c57", "#e6b682"],
  RUST: Tones = ["#744826", "#aa7142", "#cf965f"],
  CREAM: Tones = ["#c9ad89", "#f2e1c8", "#fffaf0"],
  HORN: Tones = ["#5f4229", "#9a7349", "#d3ac7c"],
  TIP: Tones = ["#a98a63", "#dcc39c", "#f7e9cd"],
  NOSE: Tones = ["#140d09", "#33241a", "#6b5342"];
const EAR = { fur: FUR, inner: ["#c28a72", "#efc6ae", "#ffe5d6"] as Tones, tip: RUST, back: RUST };
const LIP = "#5e4029",
  NONE: Worn = { behind: "", front: "", shade: "" };
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
/** One antler: its beam and its three tines, each point with how thick it is there. Out is more x, up is less y. */
const ANTLER: [x: number, y: number, z: number, thick: number][][] = [
  [
    [0, 0, 0, 3.7],
    [4.5, -11, -2, 3.1],
    [11, -23, -3, 2.7],
    [14, -35, 0, 2.2],
    [11, -46, 5, 0.5],
  ],
  [
    [2.4, -7, -1, 2.5],
    [1, -15, 7, 1.7],
    [-1, -21, 12, 0.4],
  ],
  [
    [7.5, -17, -2.5, 2.4],
    [17, -23, 1, 1.7],
    [24, -31, 4, 0.4],
  ],
  [
    [13.2, -31, -1, 2],
    [20, -39, -2, 1.3],
    [23, -47, -1, 0.4],
  ],
];

function draw(p: DeerPose, lag: Lag, worn: Solids, id: string, hatted = false): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    jaw = p.mouth * 5,
    sway = p.chew * 3.4,
    up = p.nose * 1.8;
  // ---- the points of the head
  const T = P(0, -59, -6),
    D = P(sway, 9 + jaw, 13),
    C = P(0, -45, 14.5),
    R = P(0, -20 - up * 0.5, 26.5),
    NN = P(0, -7 - up * 0.6, 29);
  const side = (d: number) => ({
    A: P(d * 20, -55, -4),
    S: P(d * 33, -37, -6),
    E: P(d * 27, -24, 8),
    B: P(d * 11, -42, 14),
    J: P(d * 19.5 + sway * 0.6, -3 + jaw * 0.5, 1),
    M: P(d * 11, -15 - up * 0.4, 22),
    K: P(d * 12.5 + sway * 0.8, 2.5 + jaw * 0.8, 14),
    H: P(d * 25, -45, -28),
    G: P(d * 19, -12, -22),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, L.A, L.S, L.J, L.K, L.H, L.G, Q.A, Q.S, Q.J, Q.K, Q.H, Q.G]);

  // ---- the antlers, each piece a round stick with a lit side, a middle and a dark side
  const wideBy = hatted ? 5.5 : 0;
  const antler = (d: number) => {
    const bits: { z: number; svg: string }[] = [];
    for (const tine of ANTLER)
      for (let i = 0; i < tine.length - 1; i++) {
        const [a, b] = [tine[i], tine[i + 1]].map(([x, y, z]) =>
            P(d * (12.5 + wideBy + x * (hatted ? 1.12 : 1)), -52 + y, -6 + z)
          ),
          [ra, rb] = [tine[i][3], tine[i + 1][3]];
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          l = Math.hypot(dx, dy) || 1,
          q: V2 = [-dy / l, dx / l],
          tones = i === tine.length - 2 ? TIP : HORN;
        const at = (v: V3, r: number, k: number): V2 => [v[0] + q[0] * r * k, v[1] + q[1] * r * k],
          light = q[0] * -0.52 + q[1] * -0.62 > 0 ? 1 : -1;
        const strip = (k0: number, k1: number, fill: string) =>
          flat(
            [
              at(a, ra, k0 * light),
              at(a, ra, k1 * light),
              at(b, rb, k1 * light),
              at(b, rb, k0 * light),
            ],
            fill,
            `stroke="${fill}" stroke-width=".4" stroke-linejoin="round"`
          );
        // where two pieces meet, so that a bend is round
        const knot = (v: V3, r: number) =>
          `<circle cx="${n(v[0])}" cy="${n(v[1])}" r="${n(r * 0.98)}" fill="${HORN[0]}"/><circle cx="${n(v[0] - r * 0.16)}" cy="${n(v[1] - r * 0.2)}" r="${n(r * 0.74)}" fill="${HORN[1]}"/><circle cx="${n(v[0] - r * 0.4)}" cy="${n(v[1] - r * 0.46)}" r="${n(r * 0.36)}" fill="${HORN[2]}"/>`;
        bits.push({
          z: (a[2] + b[2]) / 2,
          svg:
            (i ? knot(a, ra) : "") +
            strip(-1, -0.25, tones[0]) +
            strip(-0.25, 0.42, tones[1]) +
            strip(0.42, 1, tones[2]),
        });
      }
    const foot = P(d * (12.5 + wideBy), -53, -5);
    return `<g>${bits
      .sort((a, b) => a.z - b.z)
      .map((b) => b.svg)
      .join(
        ""
      )}<ellipse cx="${n(foot[0])}" cy="${n(foot[1])}" rx="5" ry="2.6" fill="${HORN[0]}"/><ellipse cx="${n(foot[0] - 0.8)}" cy="${n(foot[1] - 0.7)}" rx="3.8" ry="1.7" fill="${HORN[1]}"/></g>`;
  };
  const ear = (d: number) =>
    leafEar(
      turn,
      d,
      [d * 27, -45, -8],
      33,
      [4.6, 8.6, 10.4, 8.2, 0.4],
      {
        out: 66 + (d < 0 ? p.earL : p.earR),
        turned: d < 0 ? p.turnL : p.turnR,
        fold: d < 0 ? p.foldL : p.foldR,
        swing: lag.own[d < 0 ? 0 : 1],
      },
      EAR
    );
  const ears = [ear(-1), ear(1)];

  // ---- the head
  let head = `<path d="${shape(skull)}" fill="#8f5f36" stroke="#8f5f36" stroke-width=".3" stroke-linejoin="round"/>`;
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");
  for (const [d, q] of [
    [-1, L],
    [1, Q],
  ] as const) {
    head +=
      seen(d, [T, q.A, q.B, C], RUST) +
      seen(d, [q.A, q.S, q.E, q.B], FUR) +
      seen(d, [q.S, q.J, q.E], FUR) +
      seen(d, [q.J, q.K, q.M, q.E], FUR) +
      seen(d, [q.B, q.E, q.M], FUR) +
      seen(d, [C, q.B, q.M, R], FUR);
    head +=
      seen(d, [q.J, q.K, P(d * 15.5 + sway * 0.7, -6, 11)], CREAM) +
      seen(d, [q.M, q.K, NN], CREAM) +
      seen(d, [q.K, D, NN], CREAM) +
      seen(d, [R, q.M, NN], CREAM);
  }
  // the pale spots of a young deer, over its brow
  for (const [x, y, r] of [
    [-10.5, -49.5, 2.1],
    [0, -52.6, 2.4],
    [10.5, -49.5, 2.1],
    [-5.4, -44.6, 1.6],
    [5.4, -44.6, 1.6],
  ] as const) {
    const z = 8 + (y + 55) * 0.6 - Math.abs(x) * 0.16;
    head += flat(
      [0, 1, 2, 3, 4, 5].map((i) =>
        P(x + Math.cos((i * 60 + 15) * RAD) * r, y + Math.sin((i * 60 + 15) * RAD) * r * 1.15, z)
      ),
      "#fff1dc",
      'opacity=".92"'
    );
  }

  // ---- the eyes, set to the sides in pale rings, with long lashes
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 18.6, -30.5, 11.5),
      turned = clamp(Math.cos((p.yaw + d * 30) * RAD) / Math.cos(30 * RAD), 0.2, 1.1);
    eyes += flat(
      Array.from({ length: 11 }, (_, i): V2 => {
        const a = (i / 11) * Math.PI * 2 + 0.3;
        return [
          at[0] + (Math.cos(a) * 9.6 - d * 0.6) * turned * p.eyes,
          at[1] + (Math.sin(a) * 10.2 + 0.8) * p.eyes,
        ];
      }),
      d < 0 ? "#f7e8d0" : "#e8d2b2"
    );
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      6.8 * p.eyes,
      7.8 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#cf9a66" : "#b98453", d < 0 ? "#f7e8d0" : "#e8d2b2", "#8a4f1c"],
      true
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 22.5, -15.5, 9);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(5.4 * turned)}" ry="3.2" fill="#ef6f5f" opacity="${n(p.blush * 0.5)}"/>`;
    }
  }

  // ---- the nose and the mouth
  const o = clamp(p.mouth) * 9,
    g = p.grin,
    lipY = -0.6 - up * 0.3;
  let muz = "";
  const end = (d: number): V3 => P(d * (8.4 + g * 1.4) + sway * 0.8, lipY + 1.8 - g * 2.7, 20),
    mid = P(sway * 0.5, lipY, 27);
  if (o > 0.4) {
    const a = end(-1),
      b = end(1),
      c = P(sway, lipY + o + 1.4, 20);
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(c[0] - 7)} ${n(c[1])} ${n(c[0])} ${n(c[1])}Q${n(c[0] + 7)} ${n(c[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] + 0.6)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 7)}H${n(b[0] + 3)}V${n(c[1] + 3)}H${n(a[0] - 3)}Z" fill="#5f2424"/><ellipse cx="${n(c[0])}" cy="${n(c[1])}" rx="5.6" ry="${n(o * 0.38)}" fill="#ea8a85"/></g>`;
  }
  for (const d of [-1, 1]) {
    const e = end(d),
      m = P(d * 4.8 + sway * 0.6, lipY + 2.3 + g * 0.5, 25.5);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LIP}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  const wide = 1 + p.puff * 0.16,
    nose = (x: number, y: number, z: number) => P(x * wide, y - up, z);
  const n1 = nose(-7.4, -14.6, 26),
    n2 = nose(7.4, -14.6, 26),
    n3 = nose(-6.6, -9.4, 28),
    n4 = nose(6.6, -9.4, 28),
    n5 = nose(0, -5.6, 29.6),
    n6 = nose(0, -11.4, 31.4),
    n7 = nose(0, -16, 27);
  muz += `<path d="M${n(n5[0])} ${n(n5[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LIP}" stroke-width="1.6"/>`;
  muz += [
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
    const h = nose(d * 4, -9.8, 30);
    muz += `<ellipse cx="${n(h[0])}" cy="${n(h[1])}" rx="${n(1.5 + p.puff * 0.7)}" ry="${n(1.1 + p.puff * 0.8)}" fill="#0b0705"/>`;
  }
  const wet = nose(-2.6, -13.4, 29.4);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="2.5" ry="1" fill="#fff" opacity=".72" transform="rotate(-10 ${n(wet[0])} ${n(wet[1])})"/>`;
  if (p.tongue > 0.03) {
    // up over the nose and down again
    const k = clamp(p.tongue),
      a = P(sway * 0.5 - 0.5, lipY + 1.4, 28),
      top = P(1.8 * k, lipY + 2.4 - (17 + up) * k, 33),
      w = 3.9;
    muz += `<path d="M${n(a[0] - w)} ${n(a[1])}C${n(a[0] - w)} ${n(top[1] + 3)} ${n(top[0] - w)} ${n(top[1])} ${n(top[0])} ${n(top[1])}C${n(top[0] + w)} ${n(top[1])} ${n(a[0] + w)} ${n(top[1] + 3)} ${n(a[0] + w)} ${n(a[1])}Q${n(a[0])} ${n(a[1] + 2.6)} ${n(a[0] - w)} ${n(a[1])}Z" fill="#ee8f8b" stroke="#c96a68" stroke-width=".8"/><path d="M${n(a[0])} ${n(a[1])}L${n(top[0])} ${n(top[1] + 3.4)}" stroke="#d67876" stroke-width="1.1" stroke-linecap="round" opacity="${n(k)}"/>`;
  }

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -56, -3], tip: 9, lean: -3, wide: 0.74, brim: 29 },
      eyes: {
        x: 18.4,
        y: [-30.5, -30.5],
        z: 18.5,
        r: 11.4,
        bend: 0.5,
        arm: [
          [29, -2.6, 11.6],
          [32.6, -4, 3],
          [35, -5.6, -7],
          [35.6, -5, -15],
        ],
        bridge: [
          [7.4, -2.4, 23],
          [2.8, -5, 25],
        ],
      },
      neck: { wide: 25, deep: 20, y: 11 },
    };
  const on = { turn, neck, yaw: p.yaw, lag, id, fit },
    h = worn.head?.(on) ?? NONE,
    gl = worn.eyes?.(on) ?? NONE,
    sc = worn.neck?.(on) ?? NONE;
  const place = (roll: number, k = 1, middle = 0) =>
    `translate(${n(p.x)} ${n(p.y)}) rotate(${n(roll)} 0 ${middle}) translate(0 9) scale(${n(p.size * (1 + (p.sx - 1) * k))} ${n(p.size * (1 + (p.sy - 1) * k))}) translate(0 -9)`;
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
    chin,
    headAt: place(p.roll),
    skull: shape(skull),
    // the farther antler first, and the ears before the antlers' feet
    body:
      h.behind +
      (p.yaw > 0 ? antler(1) + antler(-1) : antler(-1) + antler(1)) +
      ears.map((e) => e.svg).join("") +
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

export const DEER: Animal<DeerPose> = {
  rest: REST,
  acts: DEER_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [-1, 1].map(() => ({
    push: (by: Held) => -by.roll * 0.06 - by.yaw * 0.05 - by.x * 0.08,
    stiff: 170,
    calm: 9,
  })),
  // it draws air in through its nose, lowers its head to the embers, and its ears go back out of the smoke
  blowing: (b) => ({
    nose: 0.9 * b.inhale,
    puff: 1.6 * b.inhale + 0.8 * b.breath,
    pitch: 6 * b.inhale - 13 * b.breath - 5 * b.worried,
    y: 4 * b.breath,
    earL: 22 * b.breath + 24 * b.worried - 22 * b.startled,
    earR: 22 * b.breath + 24 * b.worried - 22 * b.startled,
    turnL: 40 * b.breath,
    turnR: 40 * b.breath,
    mouth: 0.26 * b.breath + 0.55 * b.startled + 0.25 * b.glad,
    grin: 0.5 - 1 * b.worried - 0.9 * b.breath + 0.6 * b.glad,
    lidL: Math.max(b.blink, 0.35 * b.breath, 0.2 * b.worried),
    lidR: Math.max(b.blink, 0.35 * b.breath, 0.2 * b.worried),
    lean: 1.5 * b.worried,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.15 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.5 + 0.5 * b.glad,
  }),
};
