// The lynx, drawn from a pose. Its own anatomy: a cat's short broad face with bars on the brow, amber eyes whose pupils open and
// close, tall ears that each end in a black brush and turn by themselves, and long whiskers of fur down both cheeks. It says very
// little and means it: it can hold still longer than anyone, and then it jumps.
import { leafEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
import { LYNX_ACTS } from "./lynxActs";
import {
  RAD,
  clamp,
  facet,
  flat,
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

export type LynxPose = Held & {
  /** Each ear: degrees out from straight up, and how far its cup is turned to the side. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  /** How far its pupils are open, 0 a slit to 1. */
  pupil: number;
  /** The fur of its cheeks standing out. */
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
const REST: LynxPose = {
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
  earL: 17,
  earR: 17,
  turnL: 10,
  turnR: 10,
  pupil: 0.72,
  ruff: 0,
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
  blush: 0.4,
};

const FUR: Tones = ["#7d6646", "#b89c74", "#dcc6a1"],
  DEEP: Tones = ["#665237", "#9a8059", "#bda27a"],
  CREAM: Tones = ["#c9b797", "#f3e9d6", "#fffaf0"],
  BAR: Tones = ["#2b221a", "#4b3c2d", "#6d5a45"],
  TUFT: Tones = ["#14110f", "#2c2622", "#4f4640"],
  EDGE = "#8a745a",
  NOSE: Tones = ["#8d4a45", "#c0706a", "#e5a29a"];
const EAR = { fur: FUR, inner: ["#a89273", "#ddccae", "#f5e9d2"] as Tones, tip: TUFT, back: TUFT },
  WIDE = [9, 10.4, 8.6, 5, 0.8] as const;
const LINE = "#4a3a2c",
  NONE: Worn = { behind: "", front: "", shade: "" };
const ROOT = [
    [-6, -20.5],
    [6, -20.5],
    [15, -12.5],
    [11.5, -2.6],
    [0, 1],
    [-11.5, -2.6],
    [-15, -12.5],
  ] as const,
  FRONT = [
    [-4, -17.6],
    [4, -17.6],
    [9.6, -11.6],
    [7.2, -5.6],
    [0, -4.2],
    [-7.2, -5.6],
    [-9.6, -11.6],
  ] as const;
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);

function draw(p: LynxPose, lag: Lag, worn: Solids, id: string, { head: hatted }: Has = {}): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    o = clamp(p.mouth) * 13;
  const T = P(0, -57, -5),
    F = P(0, -44, 14),
    R = P(0, -26, 22),
    D = P(p.wag * 0.6, 8.5 + o * 0.6, 9);
  const side = (d: number) => ({
    A: P(d * 18, -55, -5),
    S: P(d * 33.5, -43, -6),
    B: P(d * 9, -43.5, 14),
    C: P(d * 28, -34, 8),
    K: P(d * 38, -21, -3),
    E: P(d * 17, -20, 18),
    J: P(d * 26, 1.5 + o * 0.3, 4),
    r: P(d * 6.4, -26, 21),
    H: P(d * 32, -42, -26),
    G: P(d * 30, -6, -22),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, ...[L, Q].flatMap((s) => [s.A, s.S, s.K, s.J, s.H, s.G])]);
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");

  // ---- ears, each with its black brush, a brown edge round it so that it shows at night
  const ears = [-1, 1].map((d) => {
    const root: V3 = [d * (hatted ? 27 : 21), hatted ? -44 : -48.5, -7],
      out = (d < 0 ? p.earL : p.earR) + (hatted ? 22 : 0),
      swing = lag.own[0] * 0.7,
      long = 31,
      ear = leafEar(
        turn,
        d,
        root,
        long,
        WIDE,
        { out, turned: d < 0 ? p.turnL : p.turnR, fold: 0, swing },
        EAR
      );
    const a = out * RAD + swing * RAD * d * 0.75,
      bend = lag.own[1] * 0.16,
      along = (k: number, off: number): V3 =>
        turn([
          root[0] + d * (Math.sin(a) * k + Math.cos(a) * off),
          root[1] - Math.cos(a) * k + Math.sin(a) * off,
          -9,
        ]);
    let tuft = "",
      edge = "";
    for (const [b, end, lean] of [
      [1.9, 41, 1.6],
      [2.4, 45, -0.6],
    ] as const) {
      const e = along(end, lean + bend * d),
        m = along(long - 9, 0);
      edge += flat(
        [along(long - 8, -b), e, along(long - 8, b)],
        EDGE,
        `stroke="${EDGE}" stroke-width="1.5" stroke-linejoin="round"`
      );
      tuft += facet([along(long - 8, -b), e, m], TUFT) + facet([m, e, along(long - 8, b)], TUFT);
    }
    return { svg: edge + tuft + ear.svg, z: ear.z };
  });

  // ---- the long whiskers of fur down its cheeks, each barred
  // what is under its chin hangs behind the things round its neck
  let ruff = "",
    beard = "";
  for (const d of [-1, 1]) {
    const sw = lag.own[2] * 0.2,
      out = 1 + Math.min(p.ruff, 1.3) * 0.42;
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
      if (bar)
        ruff += facet(
          [mix3(a, e, 0.52), mix3(b, e, 0.52), mix3(b, e, 0.72), mix3(a, e, 0.72)],
          BAR
        );
    };
    beard += facet(
      [
        P(d * 36, -28, -9),
        P(d * 41, -13, -8),
        P(d * 36, 3, -7),
        P(d * 22, 9, -5),
        P(d * 14, 4, -5),
      ],
      CREAM
    );
    lock(P(d * 35, -36, -10), P(d * 40, -20, -9), 49, -17, FUR, false);
    lock(P(d * 38, -24, -8), P(d * 35, -7, -6), 53, 0, CREAM, true);
    lock(P(d * 37, -13, -7), P(d * 25, 3, -4), 47.5, 15, CREAM, true);
    lock(P(d * 30, -4, -5), P(d * 12, 7, -1), 32, 21, CREAM, false, true);
  }

  // ---- the head, with the bars of its brow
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
      seen(d, [R, s.r, s.E], CREAM);
    const u = mix3(T, s.A, 0.34),
      v = mix3(T, s.A, 0.56),
      w = mix3(F, s.B, 0.72),
      q = mix3(s.A, s.S, 0.26),
      q2 = mix3(s.A, s.S, 0.46),
      e = mix3(s.B, s.C, 0.34);
    head +=
      seen(d, [mix3(u, w, 0.06), mix3(v, w, 0.06), w], BAR) +
      seen(d, [mix3(q, e, 0.1), mix3(q2, e, 0.1), mix3(q2, e, 0.86)], BAR) +
      seen(
        d,
        [mix3(s.C, s.K, 0.12), mix3(s.C, s.K, 0.98), mix3(mix3(s.C, s.K, 0.3), s.E, 0.2)],
        BAR
      );
  }

  // ---- the eyes: amber, rimmed dark, the pupil open or shut
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 17, -31.5, 14.5),
      turned = clamp(Math.cos((p.yaw + d * 24) * RAD) / Math.cos(24 * RAD), 0.2, 1.08),
      rx = 7.2 * p.eyes,
      ry = 7.7 * p.eyes;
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
      [d < 0 ? "#dbc7a3" : "#cbb48e", d < 0 ? "#efe4cf" : "#dfd1b8", "#c97b1d"],
      0,
      { rim: "#a8661a", lit: "#eab04a", open: p.pupil, slit: 0.24 }
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 27, -14, 9);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(6 * turned)}" ry="3.6" fill="#ef7a68" opacity="${n(p.blush * 0.55)}"/>`;
    }
  }

  // ---- the muzzle: two broad pads with their dots, a chin of white fur, and the nose
  const M = (x: number, y: number, z: number) => {
    const far = (z - 18) / 12;
    return P(x + p.wag * 4 * far, y - p.nose * 3 * far, z);
  };
  const root = ROOT.map(([x, y]) => M(x, y, 18)),
    front = FRONT.map(([x, y]) => M(x, y, 29)),
    face = M(0, -11.4, 31),
    g = p.grin,
    mid = M(0, -6.6, 30),
    low = M(p.wag * 0.4, 0.6 + o, 25),
    end = (d: number): V3 => M(d * (10.6 + g * 1.8), -3.4 - g * 2.8, 24),
    a = end(-1),
    b = end(1),
    cx = low[0];
  let muz = `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 9)} ${n(low[1] + 5)} ${n(cx)} ${n(low[1] + 5)}Q${n(cx + 9)} ${n(low[1] + 5)} ${n(b[0])} ${n(b[1])}Z" fill="#e6d9c0"/>`;
  if (o > 0.4)
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 8.4)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + 8.4)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] - 2)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#5f2320"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="6.4" ry="${n(o * 0.42)}" fill="#ee918a"/></g>`;
  if (p.tongue > 0.03) {
    const k = clamp(p.tongue),
      y0 = mid[1] + 1.4 + o * 0.4,
      ty = low[1] + 4.6 * k;
    muz += `<path d="M${n(cx - 3.8)} ${n(y0)}C${n(cx - 4.6)} ${n(ty)} ${n(cx - 3)} ${n(ty + 1.6)} ${n(cx)} ${n(ty + 1.6)}C${n(cx + 3)} ${n(ty + 1.6)} ${n(cx + 4.6)} ${n(ty)} ${n(cx + 3.8)} ${n(y0)}Z" fill="#ee8f8b" stroke="#c96a68" stroke-width=".8"/>`;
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
      m = M(d * 5.2, -2.4 + g * 0.6, 28.5);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>`;
    for (const [x, y] of [
      [8, -10.6],
      [11.4, -9.4],
      [9.4, -7.4],
    ] as const) {
      const q = M(d * x, y, 26);
      if (d * (q[0] - mid[0]) > 2)
        muz += `<circle cx="${n(q[0])}" cy="${n(q[1])}" r=".85" fill="${LINE}" opacity=".75"/>`;
    }
  }
  const rim = [
      [-6.2, -18.6],
      [0, -20.2],
      [6.2, -18.6],
      [3.4, -13.6],
      [0, -12],
      [-3.4, -13.6],
    ].map(([x, y]) => M(x, y, 30)),
    tip = M(0, -17, 33.6),
    foot = M(0, -12, 31);
  muz +=
    `<path d="M${n(foot[0])} ${n(foot[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LINE}" stroke-width="1.6"/>` +
    rim.map((v, i) => facet([v, rim[(i + 1) % 6], tip], NOSE)).join("");
  const wet = M(-2, -18.4, 32.4);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="1.8" ry=".8" fill="#fff" opacity=".65" transform="rotate(-10 ${n(wet[0])} ${n(wet[1])})"/>`;

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -54.5, -6], tip: 9, lean: -4, wide: 0.88, brim: 32 },
      eyes: {
        x: 17,
        y: [-31.5, -31.5],
        z: 20.5,
        r: 10.8,
        bend: 0.42,
        arm: [
          [27.5, -2, 14],
          [33.5, -3.6, 5],
          [37.5, -5, -5],
          [39.5, -5, -13],
        ],
        bridge: [
          [6.4, -2.4, 24],
          [2.6, -4.6, 25],
        ],
      },
      neck: { wide: 30, deep: 22, y: 13.5 },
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

export const LYNX: Animal<LynxPose> = {
  rest: REST,
  acts: LYNX_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.05 - by.yaw * 0.05 - by.x * 0.06, stiff: 210, calm: 11 },
    { push: (by: Held) => -by.yaw * 0.09 - by.x * 0.14 - by.roll * 0.1, stiff: 120, calm: 6 },
    { push: (by: Held) => -by.yaw * 0.07 - by.x * 0.12 - by.roll * 0.08, stiff: 100, calm: 7.5 },
  ],
  // it leans in slowly, eyes narrow at the heat, and its ears go back; when the flame is up its pupils close to a slit
  blowing: (b) => ({
    pitch: 6 * b.inhale - 9 * b.breath - 4 * b.worried,
    y: 4 * b.breath - 3 * b.inhale,
    nose: 0.3 * b.inhale,
    earL: 17 + 20 * b.breath + 34 * b.worried - 8 * b.startled,
    earR: 17 + 20 * b.breath + 34 * b.worried - 8 * b.startled,
    turnL: 10 + 30 * b.worried,
    turnR: 10 + 30 * b.worried,
    pupil: 0.72 + 0.28 * b.startled + 0.2 * b.worried - 0.25 * b.breath,
    ruff: 0.25 * b.inhale + 0.9 * b.startled,
    mouth: 0.18 * b.breath + 0.45 * b.startled + 0.25 * b.glad,
    grin: 0.7 - 1.1 * b.worried - 0.8 * b.breath + 0.6 * b.glad,
    lidL: Math.max(b.blink, 0.14 * b.breath, 0.08 * b.worried),
    lidR: Math.max(b.blink, 0.14 * b.breath, 0.08 * b.worried),
    lean: 1.5 * b.worried + 1.8 * b.breath,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.16 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.4 + 0.5 * b.glad,
  }),
};
