// The badger, drawn from a pose. Its own anatomy: a long low wedge of a head, white with two dark bands that run from the ears
// over the eyes to the nose; small round ears set low, tipped with white; a snout that digs and finds everything out, because it
// can hardly see; earth on its nose afterward; and gray fur down its neck that it can stand on end.
import { BADGER_ACTS } from "./badgerActs";
import { roundEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
import {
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

export type BadgerPose = Held & {
  /** Each ear: degrees it lies down, and how far it is turned to the side. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  /** The snout: up, to a side, and how far it reaches. */
  nose: number;
  wag: number;
  reach: number;
  /** Earth on its nose, 0 to 1. */
  earth: number;
  /** The gray fur of its neck and cheeks standing out. */
  fluff: number;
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
const REST: BadgerPose = {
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
  wag: 0,
  reach: 0,
  earth: 0,
  fluff: 0,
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

const WHITE: Tones = ["#b9b2a6", "#ece6da", "#fffdf6"],
  BAND: Tones = ["#1c1917", "#38322e", "#5d544d"],
  GRAY: Tones = ["#5d5a59", "#8b8784", "#b9b4ae"],
  THROAT: Tones = ["#25211e", "#403a35", "#5e564f"],
  NOSE: Tones = ["#0e0b0a", "#2a2321", "#6a5c57"];
const EAR = { fur: BAND, inner: ["#b8a497", "#e6d5c9", "#fbf1e8"] as Tones, back: BAND };
const LIP = "#4a403a",
  SOIL = ["#6b4a30", "#835d3d", "#54381f"],
  NONE: Worn = { behind: "", front: "", shade: "" };
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);

function draw(
  p: BadgerPose,
  lag: Lag,
  worn: Solids,
  id: string,
  { head: hatted }: Has = {}
): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    o = clamp(p.mouth) * 11;
  /** A point on the snout, which moves more the farther out it is. */
  const M = (x: number, y: number, z: number) => {
    const far = clamp((z - 16) / 26, 0, 1.2);
    return P(x + p.wag * 7 * far, y - p.nose * 6 * far, z + p.reach * 7 * far);
  };
  const T = P(0, -55, -4),
    F = P(0, -42, 13),
    R = M(0, -24, 27),
    N0 = M(0, -13.5, 43),
    D = P(p.wag, 11 + o * 0.7, 9);
  const side = (d: number) => ({
    A: P(d * 10, -55.5, -3),
    S: P(d * 28, -50, -9),
    W: P(d * 38, -36, -10),
    K: P(d * 42, -17, -6),
    J: P(d * 27, 3 + o * 0.3, 3),
    B: P(d * 6.5, -41.5, 13),
    C: P(d * 27, -36, 7),
    r: M(d * 5.8, -23, 27),
    E: M(d * 20.5, -17.5, 18),
    n1: M(d * 4.8, -12.8, 42),
    q: M(d * 10, -6.5, 36),
    L: M(d * 14.5, 0.5, 25),
    H: P(d * 34, -42, -28),
    G: P(d * 31, -5, -22),
  });
  const chinAt = M(0, 5 + o * 0.9, 20),
    L = side(-1),
    Q = side(1),
    skull = hull([T, D, ...[L, Q].flatMap((s) => [s.A, s.S, s.W, s.K, s.J, s.L, s.q, s.H, s.G])]);
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");

  // ---- ears, low at the sides, and the gray fur that hangs from its cheeks
  const ears = [-1, 1].map((d) =>
    roundEar(
      turn,
      d,
      [d * (hatted ? 36 : 34), hatted ? -40 : -44, -8],
      11,
      6.8,
      {
        drop: 36 + (d < 0 ? p.earL : p.earR) + (hatted ? 10 : 0),
        turned: d < 0 ? p.turnL : p.turnR,
        swing: lag.own[0] * 0.5,
      },
      EAR
    )
  );
  let fur = "";
  for (const d of [-1, 1]) {
    const sw = lag.own[1] * 0.16,
      out = 1 + Math.min(p.fluff, 1.3) * 0.62;
    const lock = (a: V3, b: V3, x: number, y: number, tones: Tones) => {
      const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        t = P(d * x + sw, y, -8),
        tip: V3 = [m[0] + (t[0] - m[0]) * out, m[1] + (t[1] - m[1]) * out, t[2]];
      fur += facet([a, m, tip], tones) + facet([m, b, tip], tones);
    };
    lock(P(d * 37, -34, -14), P(d * 43, -18, -14), 51, -20, GRAY);
    lock(P(d * 41, -23, -13), P(d * 38, -6, -11), 52, -5, GRAY);
    lock(P(d * 40, -12, -11), P(d * 28, 4, -6), 45.5, 8.5, GRAY);
    lock(P(d * 33, -3, -8), P(d * 15, 9, -2), 31, 17, THROAT);
  }

  // ---- the head: white, the two bands, white cheeks
  let head = `<path d="${shape(skull)}" fill="${GRAY[1]}" stroke="${GRAY[1]}" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const [d, s] of [
    [-1, L],
    [1, Q],
  ] as const) {
    head +=
      seen(d, [s.G, s.J, D], THROAT) +
      seen(d, [s.J, D, chinAt, s.L], THROAT) +
      seen(d, [s.S, s.W, s.C], WHITE) +
      seen(d, [s.W, s.K, s.E, s.C], WHITE) +
      seen(d, [s.K, s.J, s.E], WHITE) +
      seen(d, [s.J, s.L, s.E], WHITE);
    head += seen(d, [T, s.A, s.B, F], WHITE) + seen(d, [s.A, s.S, s.C, s.B], BAND);
  }
  let snout = "";
  for (const [d, s] of [
    [-1, L],
    [1, Q],
  ] as const)
    snout +=
      seen(d, [F, s.B, s.r, R], WHITE) +
      seen(d, [s.B, s.C, s.E, s.r], BAND) +
      seen(d, [s.E, s.L, s.q], WHITE) +
      seen(d, [R, s.r, s.n1, N0], WHITE) +
      seen(d, [s.r, s.E, s.q, s.n1], BAND);

  // ---- the eyes, small, in the bands: a rim of lighter fur keeps them from being lost there
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 17.2, -31.5, 14.5),
      turned = clamp(
        Math.cos(((p.yaw + d * 24) * Math.PI) / 180) / Math.cos((24 * Math.PI) / 180),
        0.2,
        1.08
      ),
      rx = 5.6 * p.eyes,
      ry = 6.4 * p.eyes;
    eyes += `<ellipse cx="${n(at[0])}" cy="${n(at[1] - 0.2)}" rx="${n((rx + 2.3) * turned)}" ry="${n(ry + 2.2)}" fill="${d < 0 ? "#81756b" : "#6d625a"}"/>`;
    eyes += furEye(`${id}eye${d}`, d, at, rx, ry, turned, { ...p, lid: d < 0 ? p.lidL : p.lidR }, [
      d < 0 ? "#8d8177" : "#776b62",
      d < 0 ? "#95887d" : "#7c7067",
      "#8a5526",
    ]);
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 30, -14, 6);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(6 * turned)}" ry="3.6" fill="#ef7a68" opacity="${n(p.blush * 0.55)}"/>`;
    }
  }

  // ---- the mouth under the snout, and the nose that does the work
  const g = p.grin,
    mid = M(0, -2.6, 40),
    end = (d: number): V3 => M(d * (10.5 + g * 2), 1.6 - g * 3, 27),
    a = end(-1),
    b = end(1),
    low = M(0, 1 + o, 31),
    cx = low[0];
  let muz =
    facet([L.L, chinAt, Q.L, mid], WHITE) +
    `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 8.5)} ${n(low[1] + 4.6)} ${n(cx)} ${n(low[1] + 4.6)}Q${n(cx + 8.5)} ${n(low[1] + 4.6)} ${n(b[0])} ${n(b[1])}Z" fill="#d9d1c3"/>`;
  if (o > 0.4)
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 8)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + 8)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1])} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#571f1f"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="6" ry="${n(o * 0.42)}" fill="#ea8a85"/></g>`;
  if (p.tongue > 0.03) {
    const k = clamp(p.tongue),
      y0 = mid[1] + 1 + o * 0.5,
      ty = low[1] + 6 * k;
    muz += `<path d="M${n(cx - 3.8)} ${n(y0)}C${n(cx - 4.4)} ${n(ty)} ${n(cx - 3)} ${n(ty + 1.4)} ${n(cx)} ${n(ty + 1.4)}C${n(cx + 3)} ${n(ty + 1.4)} ${n(cx + 4.4)} ${n(ty)} ${n(cx + 3.8)} ${n(y0)}Z" fill="#ee8f8b" stroke="#c96a68" stroke-width=".8"/>`;
  }
  // the front of the snout, over the mouth: two soft lips
  for (const [d, s] of [
    [-1, L],
    [1, Q],
  ] as const) {
    const e = end(d),
      m = M(d * 5.4, 1.4 + g * 0.5, 36);
    muz +=
      seen(d, [s.n1, s.q, m, mid], WHITE) +
      seen(d, [s.q, s.L, m], WHITE) +
      `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1] + 1)} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LIP}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
  const rim = [
      [-7.8, -13.6],
      [0, -16.6],
      [7.8, -13.6],
      [6.4, -7.6],
      [0, -4.6],
      [-6.4, -7.6],
    ].map(([x, y]) => M(x, y, 43)),
    tip = M(0, -11, 48.5);
  muz +=
    `<path d="M${n(rim[4][0])} ${n(rim[4][1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LIP}" stroke-width="1.7"/>` +
    rim.map((v, i) => facet([v, rim[(i + 1) % 6], tip], NOSE)).join("");
  for (const d of [-1, 1]) {
    const q = M(d * 3.5, -8.6, 46);
    muz += `<ellipse cx="${n(q[0])}" cy="${n(q[1])}" rx="1.5" ry="1" fill="#080605"/>`;
  }
  const wet = M(-2.8, -13, 46.5);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="2.4" ry="1" fill="#fff" opacity=".7" transform="rotate(-10 ${n(wet[0])} ${n(wet[1])})"/>`;
  if (p.earth > 0.03) {
    const k = clamp(p.earth);
    (
      [
        [-4.8, -16.2, 2.5],
        [1.4, -17.8, 3],
        [6.2, -14.4, 2.2],
        [-8.8, -10.6, 1.7],
        [3.8, -21, 1.6],
        [-1.6, -21.4, 1.3],
      ] as const
    ).forEach(([x, y, r], i) => {
      const c = M(x, y, 44),
        s = r * k;
      muz += `<path d="M${n(c[0] - s)} ${n(c[1] + s * 0.5)}L${n(c[0] - s * 0.4)} ${n(c[1] - s * 0.8)}L${n(c[0] + s * 0.7)} ${n(c[1] - s * 0.6)}L${n(c[0] + s)} ${n(c[1] + s * 0.5)}L${n(c[0])} ${n(c[1] + s * 0.9)}Z" fill="${SOIL[i % 3]}"/>`;
    });
  }

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -53, -6], tip: 9, lean: -4, wide: 0.88, brim: 33 },
      eyes: {
        x: 17.2,
        y: [-31.5, -31.5],
        z: 20,
        r: 10.6,
        bend: 0.42,
        arm: [
          [27.5, -2, 14],
          [33.5, -3.6, 5],
          [39, -5, -5],
          [41, -5, -13],
        ],
        bridge: [
          [6.6, -2.4, 23],
          [2.6, -4.6, 24],
        ],
      },
      neck: { wide: 30, deep: 22, y: 14 },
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
    chin,
    headAt: place(p.roll),
    skull: shape(skull),
    body:
      ht.behind +
      ears.map((e) => e.svg).join("") +
      fur +
      head +
      inside(blush) +
      snout +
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

export const BADGER: Animal<BadgerPose> = {
  rest: REST,
  acts: BADGER_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.05 - by.yaw * 0.04 - by.x * 0.06, stiff: 170, calm: 10 },
    { push: (by: Held) => -by.yaw * 0.07 - by.x * 0.12 - by.roll * 0.08, stiff: 110, calm: 7.5 },
  ],
  // it gets down low, close to the embers, and blows along the ground the way it blows earth out of a hole
  blowing: (b) => ({
    pitch: 5 * b.inhale - 12 * b.breath - 4 * b.worried,
    y: 7 * b.breath - 2 * b.inhale,
    nose: 0.6 * b.inhale - 0.3 * b.breath,
    reach: 0.9 * b.breath,
    wag: 0,
    earL: 18 * b.breath + 24 * b.worried - 12 * b.startled,
    earR: 18 * b.breath + 24 * b.worried - 12 * b.startled,
    fluff: 0.3 * b.inhale + 1 * b.startled,
    mouth: 0.22 * b.breath + 0.5 * b.startled + 0.3 * b.glad,
    grin: 0.6 - 1 * b.worried - 0.9 * b.breath + 0.6 * b.glad,
    earth: 0.7 * b.glad,
    lidL: Math.max(b.blink, 0.35 * b.breath, 0.2 * b.worried),
    lidR: Math.max(b.blink, 0.35 * b.breath, 0.2 * b.worried),
    lean: 1.5 * b.worried,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.18 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.45 + 0.5 * b.glad,
  }),
};
