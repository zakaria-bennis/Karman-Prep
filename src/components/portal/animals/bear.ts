// The bear, drawn from a pose. Its own anatomy: a great wide head with loose fur at the cheeks, a heavy muzzle, lips that can
// reach out and pout by themselves, jowls that tremble, and round ears that turn to listen behind it. It is slow, it stands up
// to see better, it scratches its back, and it hugs.
import { BEAR_ACTS } from "./bearActs";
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

export type BearPose = Held & {
  /** Each ear: degrees it lies down, and how far it is turned to the side. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  /** The muzzle: up, to a side, and how far it reaches. */
  nose: number;
  wag: number;
  reach: number;
  /** The lower lip pushed out, 0 to 1; the jowls full of air; the tongue out of its mouth, and to a side. */
  lip: number;
  puff: number;
  tongue: number;
  lick: number;
  /** Its fur standing out. */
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
const REST: BearPose = {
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
  lip: 0.2,
  puff: 0,
  tongue: 0,
  lick: 0,
  fluff: 0,
  mouth: 0,
  grin: 1,
  lookX: 0,
  lookY: 0,
  lean: 0,
  low: 0,
  eyes: 1,
  blush: 0.5,
};

const FUR: Tones = ["#6b4425", "#a37347", "#cd9c69"],
  DEEP: Tones = ["#553419", "#875a36", "#ab7b4e"],
  CREAM: Tones = ["#c39d70", "#ecd5b0", "#fdf0d6"],
  NOSE: Tones = ["#120c08", "#2f2017", "#6b5342"];
const EAR = { fur: FUR, inner: ["#3d2413", "#5f3c22", "#7d5434"] as Tones, back: DEEP };
const LIP = "#5a3a22",
  NONE: Worn = { behind: "", front: "", shade: "" };
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
/** The muzzle: where it leaves the face, and its front, from the top round by the right. */
const ROOT = [
  [0, -23.5],
  [11, -21],
  [18, -12],
  [15.5, -0.5],
  [0, 4.5],
  [-15.5, -0.5],
  [-18, -12],
  [-11, -21],
] as const;
const FRONT = [
  [0, -19.5],
  [7.4, -18.4],
  [12, -11],
  [9.4, -2.6],
  [0, -0.4],
  [-9.4, -2.6],
  [-12, -11],
  [-7.4, -18.4],
] as const;

function draw(p: BearPose, lag: Lag, worn: Solids, id: string, { head: hatted }: Has = {}): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    jaw = p.mouth * 7;
  const T = P(0, -61, -6),
    D = P(p.wag, 12 + jaw, 11),
    F = P(0, -47, 17),
    R = P(0, -26, 23);
  const side = (d: number) => ({
    A: P(d * 22, -58, -5),
    S: P(d * 37, -41, -4),
    B: P(d * 16, -44, 17),
    E: P(d * 19, -27, 19),
    K: P(d * (42 + p.puff * 2), -17, 1),
    J: P(d * (27 + p.puff * 2.4), 3 + jaw * 0.4, 9),
    H: P(d * 35, -42, -26),
    G: P(d * 32, -6, -20),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, L.A, L.S, L.K, L.J, L.H, L.G, Q.A, Q.S, Q.K, Q.J, Q.H, Q.G]);
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");

  // ---- ears, and the loose fur round its cheeks
  const ears = [-1, 1].map((d) =>
    roundEar(
      turn,
      d,
      [d * (hatted ? 33 : 30), hatted ? -47 : -50, -7],
      14.5,
      8.6,
      {
        drop: 12 + (d < 0 ? p.earL : p.earR) + (hatted ? 14 : 0),
        turned: d < 0 ? p.turnL : p.turnR,
        swing: lag.own[0] * 0.5,
      },
      EAR
    )
  );
  let fur = "";
  for (const d of [-1, 1]) {
    const sw = lag.own[1] * 0.12,
      out = 1 + p.fluff * 0.9,
      lock = (a: V3, b: V3, x: number, y: number) => {
        const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
          tip = P(d * x * 1 + sw, y, -5);
        fur +=
          facet([a, m, [m[0] + (tip[0] - m[0]) * out, m[1] + (tip[1] - m[1]) * out, tip[2]]], FUR) +
          facet([m, b, [m[0] + (tip[0] - m[0]) * out, m[1] + (tip[1] - m[1]) * out, tip[2]]], DEEP);
      };
    lock(P(d * 36, -40, -6), P(d * 41, -27, -4), 44.5, -28);
    lock(P(d * 39, -30, -5), P(d * 41.5, -15, -3), 48.5, -14.5);
    lock(P(d * 39, -18, -3), P(d * 30, -2, 0), 46.5, -2);
    lock(P(d * 34, -9, 0), P(d * 21, 4, 4), 37, 8);
  }
  const tuft = hatted
    ? ""
    : facet([P(-7, -59, 0), P(-2.4, -68 - p.fluff * 4, 3), P(1, -57, 6)], FUR) +
      facet([P(-1.5, -58, 5), P(3.6, -70.5 - p.fluff * 4, 4), P(7.5, -58.5, 1)], FUR);

  // ---- the head
  let head = `<path d="${shape(skull)}" fill="${DEEP[1]}" stroke="${DEEP[1]}" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const [d, q] of [
    [-1, L],
    [1, Q],
  ] as const)
    head +=
      seen(d, [T, q.A, q.B, F], FUR) +
      seen(d, [q.A, q.S, q.E, q.B], FUR) +
      seen(d, [q.S, q.K, q.E], FUR) +
      seen(d, [F, q.B, q.E, R], FUR) +
      seen(d, [q.K, q.J, q.E], FUR) +
      seen(d, [q.J, D, R, q.E], DEEP);

  // ---- the eyes
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 18.2, -30.5, 17.5),
      turned = clamp(
        Math.cos(((p.yaw + d * 22) * Math.PI) / 180) / Math.cos((22 * Math.PI) / 180),
        0.2,
        1.08
      );
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      6.1 * p.eyes,
      7 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#c18f5e" : "#a5734a", d < 0 ? "#c4925f" : "#9c6b42", "#8a4f1c"]
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 30, -15, 11);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(6.4 * turned)}" ry="3.8" fill="#ef6f5f" opacity="${n(p.blush * 0.5)}"/>`;
    }
  }

  // ---- the muzzle, a block that stands out; its mouth under it, and the lip that has a will of its own
  const M = (x: number, y: number, z: number) => {
    const far = (z - 20) / 16;
    return P(
      x * (1 + p.puff * 0.07) + p.wag * 5 * far,
      y - p.nose * 4.5 * far,
      z + p.reach * 6 * far
    );
  };
  const root = ROOT.map(([x, y]) => M(x, y, 19.5)),
    front = FRONT.map(([x, y]) => M(x, y, 34)),
    face = M(0, -9.5, 36.5),
    o = clamp(p.mouth) * 13,
    g = p.grin,
    lipY = -1;
  const end = (d: number): V3 => M(d * (11.5 + g * 2), lipY + 1.6 - g * 3.2, 26),
    mid = M(0, lipY + 0.4, 34.5);
  let muz = "";
  const a = end(-1),
    b = end(1),
    low = M(p.wag * 0.6, lipY + 1.5 + o, 27);
  // the chin and its lip
  const w = 7 + p.lip * 2.6,
    h = 4.6 + p.lip * 3.6,
    chinTop = low[1] - 0.6,
    cx = low[0],
    cy = chinTop + h * 0.5 + p.lip * 0.6;
  muz += `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 11)} ${n(cy + h * 0.9)} ${n(cx)} ${n(cy + h * 0.9)}Q${n(cx + 11)} ${n(cy + h * 0.9)} ${n(b[0])} ${n(b[1])}Z" fill="#cfab7e"/>`;
  if (o > 0.4)
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 9.5)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + 9.5)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1])} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#5a2020"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="7" ry="${n(o * 0.42)}" fill="#ea8a85"/></g>`;
  if (p.lip > 0.02)
    muz += `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(w)}" ry="${n(h * 0.62)}" fill="#e3c49a"/><path d="M${n(cx - w * 0.7)} ${n(cy + h * 0.44)}Q${n(cx)} ${n(cy + h * 0.86)} ${n(cx + w * 0.7)} ${n(cy + h * 0.44)}" stroke="#a97f52" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="${n(p.lip)}"/>`;
  if (p.tongue > 0.03) {
    const k = clamp(p.tongue),
      tx = cx + p.lick * 9,
      ty = low[1] - 1 + (7 + o * 0.2) * k - Math.abs(p.lick) * 4 * k;
    muz += `<path d="M${n(cx - 4.6)} ${n(mid[1] + 1 + o * 0.5)}C${n(cx - 5)} ${n(ty)} ${n(tx - 5)} ${n(ty + 1.4)} ${n(tx)} ${n(ty + 1.4)}C${n(tx + 5)} ${n(ty + 1.4)} ${n(cx + 5)} ${n(ty)} ${n(cx + 4.6)} ${n(mid[1] + 1 + o * 0.5)}Z" fill="#ee8f8b" stroke="#c96a68" stroke-width=".8"/><path d="M${n(cx)} ${n(mid[1] + 2 + o * 0.5)}L${n((cx + tx) / 2)} ${n(ty - 2)}" stroke="#d67876" stroke-width="1.1" stroke-linecap="round" opacity="${n(k)}"/>`;
  }
  const shadow = `<path d="${shape(hull(root).map(([x, y]) => [x, y + 3] as V2))}" fill="#4a2c14" opacity=".22"/>`;
  let block = "";
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8,
      f = [root[i], root[j], front[j], front[i]];
    if (area(f) > 0) block += facet(f, CREAM);
  }
  for (let i = 0; i < 8; i++) {
    const f = [front[i], front[(i + 1) % 8], face];
    if (area(f) > 0) block += facet(f, CREAM);
  }
  muz = shadow + muz + block;
  for (const d of [-1, 1]) {
    const e = end(d),
      m = M(d * 5.6, lipY + 3.4 + g * 0.6, 32);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LIP}" stroke-width="2" stroke-linecap="round"/>`;
  }
  const N = (x: number, y: number, z: number) => M(x, y, 35 + z),
    rim = [
      [-7.6, -18.4],
      [0, -20.6],
      [7.6, -18.4],
      [6.6, -13.2],
      [0, -10],
      [-6.6, -13.2],
    ].map(([x, y]) => N(x, y, 0)),
    tip = N(0, -16, 5.4),
    foot = N(0, -10, 0);
  muz +=
    `<path d="M${n(foot[0])} ${n(foot[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LIP}" stroke-width="1.8"/>` +
    rim.map((v, i) => facet([v, rim[(i + 1) % 6], tip], NOSE)).join("");
  for (const d of [-1, 1]) {
    const q = N(d * 3.6, -13.6, 3);
    muz += `<ellipse cx="${n(q[0])}" cy="${n(q[1])}" rx="${n(1.6 + p.puff * 0.3)}" ry="${n(1.1 + p.puff * 0.35)}" fill="#0b0705"/>`;
  }
  const wet = N(-2.8, -17.6, 3.4);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="2.6" ry="1.1" fill="#fff" opacity=".7" transform="rotate(-10 ${n(wet[0])} ${n(wet[1])})"/>`;

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -57, -4], tip: 9, lean: -4, wide: 0.92, brim: 34 },
      eyes: {
        x: 18.2,
        y: [-30.5, -30.5],
        z: 23.5,
        r: 11.4,
        bend: 0.4,
        arm: [
          [29, -2, 18],
          [34.5, -3.4, 9],
          [39.5, -5, -1],
          [41.5, -5, -11],
        ],
        bridge: [
          [7, -2.4, 26.5],
          [2.8, -5, 27.5],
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
    chin,
    headAt: place(p.roll),
    skull: shape(skull),
    body:
      ht.behind +
      ears.map((e) => e.svg).join("") +
      fur +
      tuft +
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
      head: planeOf(turn, 4),
      eyes: planeOf(turn, 21),
      side: planeOf(turn, 6),
      neck: planeOf(neck, 14),
    },
  };
}

export const BEAR: Animal<BearPose> = {
  rest: REST,
  acts: BEAR_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.05 - by.yaw * 0.04 - by.x * 0.06, stiff: 150, calm: 9 },
    { push: (by: Held) => -by.yaw * 0.07 - by.x * 0.12 - by.roll * 0.08, stiff: 120, calm: 8 },
  ],
  // a great breath that fills its jowls, and out through pushed lips
  blowing: (b) => ({
    puff: 2.4 * b.inhale + 0.8 * b.breath,
    nose: 0.6 * b.inhale,
    reach: 0.9 * b.breath,
    lip: 0.2 + 0.8 * b.breath + 0.5 * b.worried,
    pitch: 6 * b.inhale - 11 * b.breath - 4 * b.worried,
    y: 5 * b.breath - 3 * b.inhale,
    earL: 26 * b.breath + 26 * b.worried - 10 * b.startled,
    earR: 26 * b.breath + 26 * b.worried - 10 * b.startled,
    fluff: 0.9 * b.startled,
    mouth: 0.2 * b.breath + 0.5 * b.startled + 0.3 * b.glad,
    grin: 0.6 - 1.1 * b.worried - 1 * b.breath + 0.6 * b.glad,
    lidL: Math.max(b.blink, 0.35 * b.breath, 0.2 * b.worried),
    lidR: Math.max(b.blink, 0.35 * b.breath, 0.2 * b.worried),
    lean: 1.5 * b.worried,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.18 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.5 + 0.5 * b.glad,
  }),
};
