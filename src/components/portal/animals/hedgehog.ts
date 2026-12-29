// The hedgehog, drawn from a pose. Its own anatomy: a coat of quills that lie flat, stand up or ripple, each side on its own;
// a hood of them it can pull down over its brow until only the nose looks out of a ball; a long snout that goes ahead of the
// rest of it, always smelling something; small round ears and bead eyes. What it wears on its eyes goes under the hood.
import { furEye } from "./eye";
import { HEDGEHOG_ACTS } from "./hedgehogActs";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
import {
  RAD,
  clamp,
  facet,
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

export type HedgehogPose = Held & {
  /** The quills on each side: 0 at rest, 1 standing straight out, -1 combed flat. */
  quillL: number;
  quillR: number;
  /** A ripple that runs through them: how strong, and where it is, -1 its left edge to 1. */
  ripple: number;
  at: number;
  /** The hood of quills over its brow: 0 back, 1 a ball with only the nose out. */
  hood: number;
  /** The snout: its tip up, to a side, and how far it reaches. */
  snout: number;
  wag: number;
  reach: number;
  /** Each ear, degrees it turns down. */
  earL: number;
  earR: number;
  puff: number;
  mouth: number;
  grin: number;
  lookX: number;
  lookY: number;
  lean: number;
  low: number;
  eyes: number;
  blush: number;
};
const REST: HedgehogPose = {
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
  quillL: 0,
  quillR: 0,
  ripple: 0,
  at: 0,
  hood: 0,
  snout: 0,
  wag: 0,
  reach: 0,
  earL: 0,
  earR: 0,
  puff: 0,
  mouth: 0,
  grin: 0.6,
  lookX: 0,
  lookY: 0,
  lean: 0,
  low: 0,
  eyes: 1,
  blush: 0.55,
};

const CREAM: Tones = ["#cba97e", "#f1dcbd", "#fff5e4"],
  TAN: Tones = ["#a9825a", "#d8b48a", "#efd3ae"],
  QUILL: Tones = ["#4a3423", "#7a5a3d", "#ab855d"],
  PALE: Tones = ["#b8976b", "#e6cfa6", "#fff2d6"],
  NOSE: Tones = ["#120c08", "#33241a", "#6e5544"],
  INNER: Tones = ["#b98469", "#e2b196", "#f6d3bd"];
const UNDER = "#4b3625",
  LIP = "#6b4a30",
  NONE: Worn = { behind: "", front: "", shade: "" };
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
/** The rows of quills, from its brow (0) to the edge of its coat (1): how many, how long, how wide. */
const ROWS: [v: number, many: number, long: number, wide: number][] = [
  [1, 15, 23, 5.4],
  [0.8, 14, 20, 5],
  [0.58, 13, 17.5, 4.7],
  [0.35, 12, 15, 4.3],
  [0.1, 11, 12.5, 3.8],
];
/** What each quill is off by, so that no two stand quite alike. */
const ODD = [0.2, -0.7, 0.9, -0.3, 0.6, -1, 0.1, 0.8, -0.5, 0.4, -0.9, 0.7, -0.1];

function draw(
  p: HedgehogPose,
  lag: Lag,
  worn: Solids,
  id: string,
  { head: hatted, eyes: glasses, neck: wrapped }: Has = {}
): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    jaw = p.mouth * 6;
  // with something on it does not roll into a ball, which would cut its glasses and stick through its scarf: it only peeps out
  const hood = clamp(p.hood) * (hatted || glasses || wrapped ? 0.4 : 1);
  // ---- the points of the face
  const nx = p.wag * 5.5,
    ny = -8.5 - p.snout * 6,
    nz = 47 + p.reach * 8;
  const T = P(0, -60, -10),
    F = P(0, -45, 13),
    R = P(nx * 0.25, -21 - p.snout, 22.5),
    N = P(nx, ny, nz),
    U = P(nx * 0.3, -0.5 - p.snout * 0.8, 24),
    D = P(0, 8.4 + jaw, 12);
  const side = (d: number) => ({
    B: P(d * 21, -39, 9),
    S: P(d * 33, -23, -1),
    E: P(d * 14, -25, 17.5),
    K: P(d * (30 + p.puff * 2), -8, 2),
    J: P(d * (13 + p.puff), 3.6 + jaw * 0.6, 10),
    M: P(d * 10.5 + nx * 0.3, -9 - p.snout * 1.4, 20.5),
    G: P(d * 27, -10, -22),
    H: P(d * 32, -40, -14),
    W: P(d * 21, -56, -14),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, F, D, L.S, L.K, L.J, L.G, L.H, L.W, Q.S, Q.K, Q.J, Q.G, Q.H, Q.W]);

  // ---- the coat: a dome from the brow round to the back, its front edge the hood
  /** A point of the coat: `a` degrees round from straight up, `v` from the brow's edge (0) to the back (1). */
  const wrap = 104 + 74 * hood;
  const coat = (a: number, v: number): V3 => {
    const s = Math.sin(a * RAD),
      c = Math.cos(a * RAD),
      edge: V3 = mix3(
        [
          s * 32,
          -20 - c * 24.5 + 7.5 * Math.exp(-((a / 17) ** 2)),
          11 + 3 * Math.exp(-((a / 17) ** 2)),
        ],
        [s * 13.5, -12 - c * 11.5, 38],
        hood
      ),
      back: V3 = mix3([s * 38, -27 - c * 34, -13], [s * 38, -26 - c * 34, -13], hood),
      u = v * 90 * RAD;
    return [
      edge[0] + (back[0] - edge[0]) * Math.sin(u),
      edge[1] + (back[1] - edge[1]) * Math.sin(u),
      edge[2] + (back[2] - edge[2]) * (1 - Math.cos(u)),
    ];
  };
  // on the side it turns away the quills stand more, so that its crown curves down to the ear
  const round = 1.1 * Math.abs(Math.sin(p.yaw * RAD)) * (1 - hood);
  type Quill = { z: number; front: boolean; svg: string };
  const quills: Quill[] = [];
  let odd = 0;
  for (const [v, many, long, wide] of ROWS)
    for (let i = 0; i < many; i++) {
      const o = ODD[odd++ % ODD.length],
        a = ((i / (many - 1)) * 2 - 1) * wrap + o * 2.4,
        s = Math.sin(a * RAD),
        c = Math.cos(a * RAD),
        u = v * 90 * RAD;
      const r = clamp(a / 60, -1, 1),
        up = p.quillL * (0.5 - r / 2) + p.quillR * (0.5 + r / 2),
        near = Math.exp(-(((a / wrap - p.at) * 3.4) ** 2)),
        stand = clamp(
          0.36 +
            0.6 * up +
            p.ripple * near +
            0.1 * hood +
            round * clamp((a * Math.sign(p.yaw)) / 34),
          0.02,
          1.25
        );
      // under a hat they are pressed flat
      const pressed = hatted && Math.abs(a) < 46 && v < 0.95 ? 0.12 : 1,
        k = stand * pressed * (0.5 + 0.5 * v);
      const out: V3 = [s * Math.sin(u), -c * Math.sin(u), Math.cos(u)],
        along: V3 = [s * Math.cos(u), -c * Math.cos(u), -Math.sin(u)],
        sw = (lag.own[0] + o * 3) * RAD;
      const dir = mix3(along, out, clamp(k, 0, 1)),
        d: V3 = [
          dir[0] * Math.cos(sw) - dir[1] * Math.sin(sw),
          dir[1] * Math.cos(sw) + dir[0] * Math.sin(sw),
          dir[2],
        ],
        len =
          (long + o * 1.6) *
          (0.86 + 0.24 * stand) *
          (pressed < 1 ? 0.8 : 1) *
          (Math.abs(a) > 112 ? 0.6 : 1),
        size = Math.hypot(...d) || 1;
      const b = coat(a, v),
        w: V3 = [c * wide, s * wide, 0],
        ridge = turn([b[0] + out[0] * 2, b[1] + out[1] * 2, b[2] + out[2] * 2]),
        l = turn([b[0] - w[0], b[1] - w[1], b[2]]),
        q = turn([b[0] + w[0], b[1] + w[1], b[2]]),
        tip = turn([
          b[0] + (d[0] / size) * len,
          b[1] + (d[1] / size) * len,
          b[2] + (d[2] / size) * len,
        ]);
      const cut = 0.66,
        tl = mix3(l, tip, cut),
        tr = mix3(q, tip, cut),
        tm = mix3(ridge, tip, cut),
        foot = turn(b);
      quills.push({
        z: foot[2] - v * 14,
        front: v < 0.7,
        svg:
          facet([l, ridge, tm, tl], QUILL) +
          facet([ridge, q, tr, tm], QUILL) +
          facet([tl, tm, tip], PALE) +
          facet([tm, tr, tip], PALE),
      });
    }
  quills.sort((a, b) => a.z - b.z);
  const arc = (v: number, m = 18) =>
    Array.from({ length: m + 1 }, (_, i) => turn(coat((i / m) * 2 * wrap - wrap, v)));
  const edge = arc(0),
    rim = arc(1),
    dome = `<path d="${shape([...edge, ...arc(0.6 + 0.4 * hood).reverse()])}" fill="${UNDER}"/>`;

  // ---- the ears, small and round, standing out of the coat
  const ear = (d: number) => {
    const drop = (d < 0 ? p.earL : p.earR) * RAD,
      at: V3 = [d * 29.5, -40, 15],
      ring = (r: number, z: number, x = 0) =>
        Array.from({ length: 8 }, (_, i): V3 => {
          const a = (i / 8) * 360 * RAD + 0.2,
            ex = Math.cos(a) * r * 0.94,
            ey = Math.sin(a) * r - r * 0.35 + x;
          return turn([
            at[0] + d * (ex * Math.cos(drop) - ey * Math.sin(drop)),
            at[1] + ey * Math.cos(drop) + ex * Math.sin(drop),
            at[2] + z,
          ]);
        });
    const outer = ring(9.4, 0),
      inner = ring(6, 1.4, 0.8),
      mid = turn([at[0], at[1] - 1.5, at[2] - 1.5]);
    return (
      outer
        .map((v, i) => facet([v, outer[(i + 1) % 8], inner[(i + 1) % 8], inner[i]], TAN))
        .join("") + inner.map((v, i) => facet([v, inner[(i + 1) % 8], mid], INNER)).join("")
    );
  };

  // ---- the face
  let head = `<path d="${shape(hull([...rim, ...edge, F, D, L.S, L.K, L.J, Q.S, Q.K, Q.J]))}" fill="${UNDER}"/>`;
  const face = hull([F, D, L.B, L.S, L.K, L.J, Q.B, Q.S, Q.K, Q.J]);
  head += `<path d="${shape(face)}" fill="#d9bb92"/>`;
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");
  for (const [d, q] of [
    [-1, L],
    [1, Q],
  ] as const) {
    head +=
      seen(d, [F, q.B, q.E, R], TAN) +
      seen(d, [q.B, q.S, q.E], TAN) +
      seen(d, [q.S, q.K, q.E], CREAM) +
      seen(d, [q.E, q.K, q.M], CREAM) +
      seen(d, [q.K, q.J, q.M], CREAM) +
      seen(d, [q.J, D, U, q.M], CREAM) +
      seen(d, [R, q.E, q.M], CREAM);
  }

  // ---- the eyes
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 14.6, -24, 15.5),
      turned = clamp(Math.cos((p.yaw + d * 24) * RAD) / Math.cos(24 * RAD), 0.2, 1.08);
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      6 * p.eyes,
      6.9 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#efd6b0" : "#dfbf95", d < 0 ? "#f6e5ca" : "#e8d0ac", "#7d4a22"]
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 22.5, -10.5, 9);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(5.6 * turned)}" ry="3.4" fill="#ef6f5f" opacity="${n(p.blush * 0.5)}"/>`;
    }
  }

  // ---- the mouth under the snout, then the snout and its nose
  const o = clamp(p.mouth) * 11,
    g = p.grin,
    my = 0.6 - p.snout * 0.6;
  let muz = "";
  const end = (d: number): V3 => P(d * (8 + g * 1.6) + nx * 0.2, my + 1.8 - g * 2.6, 17),
    mid = P(nx * 0.3, my, 24);
  if (o > 0.4) {
    const a = end(-1),
      b = end(1),
      c = P(nx * 0.2, my + o + 1, 17);
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(c[0] - 7.4)} ${n(c[1])} ${n(c[0])} ${n(c[1])}Q${n(c[0] + 7.4)} ${n(c[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] + 0.6)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 8)}H${n(b[0] + 3)}V${n(c[1] + 3)}H${n(a[0] - 3)}Z" fill="#5f2424"/><ellipse cx="${n(c[0])}" cy="${n(c[1])}" rx="5.8" ry="${n(o * 0.42)}" fill="#ea8a85"/></g>`;
  }
  for (const d of [-1, 1]) {
    const e = end(d),
      m = P(d * 4.6 + nx * 0.25, my + 2.6 + g * 0.5, 22);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LIP}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  // the snout as a cone of five sides, the ones that face away first
  const cone = [R, Q.M, U, L.M],
    soft = `<path d="${shape(hull([...cone, N]).map(([x, y]) => [x, y + 2.6] as V2))}" fill="#8a5a32" opacity=".2"/>`;
  // turned far, its snout stands before the quills behind it; in its ball only the nose does
  const snout = cone
    .map((a, i): V3[] => [a, cone[(i + 1) % 4], N])
    .sort((a, b) => a[0][2] + a[1][2] - b[0][2] - b[1][2])
    .filter((f) => area(f) > 0)
    .map((f) => facet(f, f[0] === R || f[1] === R ? TAN : CREAM))
    .join("");
  const ball = (x: number, y: number, z: number) => P(nx + x * (1 + p.puff * 0.1), ny + y, nz + z),
    ring = [
      [-4.6, -1.6],
      [0, -4.4],
      [4.6, -1.6],
      [3.4, 2.8],
      [0, 4.2],
      [-3.4, 2.8],
    ].map(([x, y]) => ball(x, y, 0)),
    top = ball(0, -0.6, 4.4);
  muz += soft;
  let nose = ring.map((v, i) => facet([v, ring[(i + 1) % 6], top], NOSE)).join("");
  for (const d of [-1, 1]) {
    const h = ball(d * 2, 1.4, 3.4);
    nose += `<ellipse cx="${n(h[0])}" cy="${n(h[1])}" rx="${n(1 + p.puff * 0.5)}" ry="${n(0.8 + p.puff * 0.6)}" fill="#0b0705"/>`;
  }
  const wet = ball(-1.6, -2.2, 3);
  nose += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="1.9" ry="1" fill="#fff" opacity=".75" transform="rotate(-16 ${n(wet[0])} ${n(wet[1])})"/>`;

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -60, -5], tip: 10, lean: -3, wide: 0.86, brim: 32 },
      eyes: {
        x: 14.6,
        y: [-24, -24],
        z: 22,
        r: 10.2,
        bend: 0.4,
        arm: [
          [24, -2, 19],
          [29, -3.4, 11],
          [33.6, -5, 2],
          [35.6, -5, -8],
        ],
        bridge: [
          [4.4, -2.4, 27],
          [1.9, -4.6, 28],
        ],
      },
      neck: { wide: 25, deep: 20, y: 12 },
    };
  const on = { turn, neck, yaw: p.yaw, lag, id, fit },
    h = worn.head?.(on) ?? NONE,
    gl = worn.eyes?.(on) ?? NONE,
    sc = worn.neck?.(on) ?? NONE;
  const place = (roll: number, k = 1, middle = 0) =>
    `translate(${n(p.x)} ${n(p.y)}) rotate(${n(roll)} 0 ${middle}) translate(0 9) scale(${n(p.size * (1 + (p.sx - 1) * k))} ${n(p.size * (1 + (p.sy - 1) * k))}) translate(0 -9)`;
  const chin = shape(
      hull([L.S, L.K, L.J, D, Q.J, Q.K, Q.S, T]).map(([x, y]) => [x * 1.03, y + 4.2] as V2)
    ),
    inside = (svg: string) => svg && `<g clip-path="url(#${id}skull)">${svg}</g>`;
  // the hood's shadow on the face under it
  const below = `<g clip-path="url(#${id}face)"><path d="${shape([...edge.map(([x, y]) => [x + 1.2, y + 4.6] as V2), ...[...rim].reverse()])}" fill="${mix("#7a4a24", UNDER, 0.3)}" opacity=".3"/></g>`;
  const far = p.yaw > 0 ? [1, -1] : [-1, 1];
  return {
    neckAt: place(p.roll * 0.3, 0.3, 6),
    neck: sc.behind.replace(
      "<!--chin-->",
      `<g clip-path="url(#${id}wool)"><path d="${chin}" fill="#0d2c55" opacity=".4"/></g>`
    ),
    chin,
    headAt: place(p.roll),
    skull: shape(skull),
    body:
      h.behind +
      quills
        .filter((q) => !q.front)
        .map((q) => q.svg)
        .join("") +
      `<clipPath id="${id}face"><path d="${shape(face)}"/></clipPath>` +
      head +
      inside(blush) +
      inside(gl.shade) +
      eyes +
      muz +
      (hood < 0.12 ? "" : snout),
    over:
      below +
      dome +
      quills
        .filter((q) => q.front)
        .map((q) => q.svg)
        .join("") +
      (hood < 0.5 ? far.map(ear).join("") : "") +
      (hood < 0.12 ? snout : "") +
      nose +
      inside(h.shade),
    eyes: gl.front,
    hat: h.front,
    plane: {
      head: planeOf(turn, 4),
      eyes: planeOf(turn, 20),
      side: planeOf(turn, 8),
      neck: planeOf(neck, 13),
    },
  };
}

export const HEDGEHOG: Animal<HedgehogPose> = {
  rest: REST,
  acts: HEDGEHOG_ACTS,
  draw,
  // what it wears on its eyes goes under the hood of quills
  order: ["eyes", "over", "side", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.07 - by.yaw * 0.06 - by.x * 0.1, stiff: 260, calm: 10 },
  ],
  // it fills its cheeks, points its snout at the embers, and its quills stand up when one jumps
  blowing: (b) => ({
    puff: 1.8 * b.inhale + 0.4 * b.breath,
    snout: 0.7 * b.inhale - 0.3 * b.breath,
    reach: 0.8 * b.breath,
    pitch: 6 * b.inhale - 11 * b.breath - 4 * b.worried,
    y: 4 * b.breath,
    quillL: 0.3 * b.inhale - 0.7 * b.breath + 1.1 * b.startled,
    quillR: 0.3 * b.inhale - 0.7 * b.breath + 1.1 * b.startled,
    hood: 0.2 * b.worried,
    earL: 24 * b.breath + 20 * b.worried,
    earR: 24 * b.breath + 20 * b.worried,
    mouth: 0.24 * b.breath + 0.5 * b.startled + 0.25 * b.glad,
    grin: 0.5 - 1 * b.worried - 0.9 * b.breath + 0.7 * b.glad,
    lidL: Math.max(b.blink, 0.35 * b.breath, 0.2 * b.worried),
    lidR: Math.max(b.blink, 0.35 * b.breath, 0.2 * b.worried),
    lean: 1.4 * b.worried,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.18 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.5 + 0.5 * b.glad,
  }),
};
