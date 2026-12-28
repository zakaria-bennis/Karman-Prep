// The wolf, drawn from a pose. Its own anatomy: a long muzzle that is dark along the top and white below, a dark peak on its brow
// with a white spot over each eye, pale gold eyes, tall ears, and a gray mane that the wind gets into. It is made for running and
// for company: it follows a thought the way it follows a scent, and when it is proud it tells the whole valley.
import { leafEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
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
import { WOLF_ACTS } from "./wolfActs";

export type WolfPose = Held & {
  /** Each ear: degrees out from straight up, and how far its cup is turned to the side. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  pupil: number;
  /** Its mane standing out, and the wind in it, -1 to 1. */
  ruff: number;
  wind: number;
  /** Its lips drawn in to a small round, for a howl. */
  howl: number;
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
const REST: WolfPose = {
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
  turnL: 6,
  turnR: 6,
  pupil: 0.62,
  ruff: 0,
  wind: 0,
  howl: 0,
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
  blush: 0.3,
};

const FUR: Tones = ["#616a75", "#949da6", "#c0c7ce"],
  DEEP: Tones = ["#4c545e", "#737c86", "#97a0a9"],
  DARK: Tones = ["#363d46", "#555e69", "#78828d"],
  WHITE: Tones = ["#bfc4c8", "#f0f1ef", "#ffffff"],
  NOSE: Tones = ["#17120f", "#2b2521", "#5a524c"];
const EAR = { fur: FUR, inner: ["#a89a98", "#dbd0cc", "#f1e9e5"] as Tones, tip: DARK, back: DEEP },
  WIDE = [11, 11.4, 8.4, 4.4, 0.6] as const;
const LINE = "#2f2a28",
  NONE: Worn = { behind: "", front: "", shade: "" };
const ROOT = [
    [-6.5, -23],
    [6.5, -23],
    [14, -14],
    [11.5, -3],
    [0, 1.5],
    [-11.5, -3],
    [-14, -14],
  ] as const,
  FRONT = [
    [-4.6, -18],
    [4.6, -18],
    [8.8, -12.4],
    [7.4, -6.4],
    [0, -4.6],
    [-7.4, -6.4],
    [-8.8, -12.4],
  ] as const,
  SKIN = [DARK, FUR, WHITE, WHITE, WHITE, WHITE, FUR] as const;
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);

function draw(p: WolfPose, lag: Lag, worn: Solids, id: string, { head: hatted }: Has = {}): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    h = clamp(p.howl),
    o = clamp(p.mouth) * 14 * (1 + 0.55 * h);
  const T = P(0, -58, -6),
    F = P(0, -43, 13),
    R = P(0, -28, 20),
    D = P(p.wag * 0.5, 9 + o * 0.5, 8);
  const side = (d: number) => ({
    A: P(d * 19, -56, -6),
    S: P(d * 34, -44, -7),
    B: P(d * 9, -43, 13),
    C: P(d * 28, -35, 7),
    K: P(d * 38.5, -22, -4),
    E: P(d * 16.5, -20, 17),
    J: P(d * 24, 2 + o * 0.25, 3),
    r: P(d * 6.6, -28, 19),
    H: P(d * 32, -42, -26),
    G: P(d * 29, -6, -22),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, ...[L, Q].flatMap((s) => [s.A, s.S, s.K, s.J, s.H, s.G])]);
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");

  const ears = [-1, 1].map((d) =>
    leafEar(
      turn,
      d,
      [d * (hatted ? 28 : 21.5), hatted ? -44 : -48, -7],
      34,
      WIDE,
      {
        out: (d < 0 ? p.earL : p.earR) + (hatted ? 24 : 0),
        turned: d < 0 ? p.turnL : p.turnR,
        fold: 0,
        swing: lag.own[0] * 0.7,
      },
      EAR
    )
  );

  // ---- the mane: long gray locks, white ones under them, and the wind in both
  // what is under its chin hangs behind the things round its neck
  let mane = "",
    beard = "";
  for (const d of [-1, 1]) {
    const sw = lag.own[2] * 0.22,
      out = 1 + Math.min(p.ruff, 1.3) * 0.36;
    beard += facet(
      [
        P(d * 36, -30, -9),
        P(d * 42, -14, -9),
        P(d * 37, 4, -8),
        P(d * 22, 10, -6),
        P(d * 12, 5, -5),
      ],
      DEEP
    );
    const lock = (a: V3, b: V3, x: number, y: number, tones: Tones, k: number, under = false) => {
      const m = mix3(a, b, 0.5),
        t = P(d * x + sw + p.wind * k, y, -9),
        e: V3 = [m[0] + (t[0] - m[0]) * out, m[1] + (t[1] - m[1]) * out, t[2]];
      const two = facet([a, m, e], tones) + facet([m, b, e], tones);
      if (under) beard += two;
      else mane += two;
    };
    lock(P(d * 34, -42, -12), P(d * 40, -26, -11), 47, -25, DEEP, 3);
    lock(P(d * 38, -30, -11), P(d * 40, -13, -10), 53, -9, FUR, 4.5);
    lock(P(d * 39, -17, -10), P(d * 33, -1, -8), 51, 7, DEEP, 5.5);
    lock(P(d * 35, -6, -8), P(d * 20, 6, -6), 40, 18, FUR, 6, true);
    lock(P(d * 25, 1, -6), P(d * 7, 8, -4), 22, 23.5, WHITE, 5, true);
  }

  // ---- the head: gray, with a dark peak on the brow, a white spot over each eye, and white cheeks
  let head = `<path d="${shape(skull)}" fill="${DEEP[1]}" stroke="${DEEP[1]}" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const [d, s] of [
    [-1, L],
    [1, Q],
  ] as const) {
    head +=
      seen(d, [s.K, s.G, s.J], WHITE) +
      seen(d, [T, s.A, s.B, F], FUR) +
      seen(d, [s.A, s.S, s.C, s.B], FUR) +
      seen(d, [s.S, s.K, s.C], DEEP) +
      seen(d, [F, s.B, s.r, R], DARK) +
      seen(d, [s.B, s.C, s.E, s.r], FUR) +
      seen(d, [s.C, s.K, s.E], WHITE) +
      seen(d, [s.K, s.J, s.E], WHITE) +
      seen(d, [s.E, s.J, D, R], WHITE) +
      seen(d, [R, s.r, s.E], WHITE);
    head +=
      seen(d, [T, mix3(T, s.A, 0.5), mix3(F, s.B, 0.9), F], DARK) +
      seen(
        d,
        [
          mix3(s.B, s.A, 0.1),
          mix3(mix3(s.B, s.C, 0.3), s.A, 0.16),
          mix3(s.B, s.C, 0.62),
          mix3(mix3(s.B, s.C, 0.34), s.E, 0.2),
        ],
        WHITE
      ) +
      seen(
        d,
        [mix3(s.C, s.E, 0.06), mix3(s.C, s.K, 0.5), mix3(mix3(s.C, s.K, 0.24), s.E, 0.4)],
        DARK
      );
  }

  // ---- the eyes: pale gold, dark at the corners, the pupil always round
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 16.4, -31, 14),
      turned = clamp(Math.cos((p.yaw + d * 24) * RAD) / Math.cos(24 * RAD), 0.2, 1.08),
      rx = 6.9 * p.eyes,
      ry = 7.1 * p.eyes;
    if (p.smile <= 0.5)
      eyes += `<path d="M${n(at[0] - d * (rx + 0.2) * turned)} ${n(at[1] + ry * 0.4)}l${n(-d * 3 * turned)} 3.6l${n(d * 4.8 * turned)} -1.2Z" fill="${LINE}"/>`;
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      rx,
      ry,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#b4bbc3" : "#9ba4ad", d < 0 ? "#dfe2e3" : "#cdd1d4", "#a88a2c"],
      0,
      { rim: "#7d6a26", lit: "#dccb76", open: p.pupil, slit: 0.8 }
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 27, -13, 8);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(6 * turned)}" ry="3.6" fill="#ee8579" opacity="${n(p.blush * 0.5)}"/>`;
    }
  }

  // ---- the long muzzle, the mouth under it, and the nose at its end
  const M = (x: number, y: number, z: number) => {
    const far = (z - 16) / 20;
    return P(x + p.wag * 4 * far, y - p.nose * 2.4 * far, z);
  };
  const root = ROOT.map(([x, y]) => M(x, y, 16)),
    front = FRONT.map(([x, y]) => M(x, y, 35)),
    g = p.grin * (1 - h),
    mid = M(0, -5.6, 35.5),
    low = M(p.wag * 0.4, 1.6 + o, 27),
    wide = 1 - 0.42 * h,
    end = (d: number): V3 => M(d * (12.4 + g * 1.6) * wide, -2.4 - g * 3 + h * 1.5, 22 + 8 * h),
    a = end(-1),
    b = end(1),
    cx = low[0],
    jaw = 9.6 * wide;
  let muz = `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - jaw)} ${n(low[1] + 5)} ${n(cx)} ${n(low[1] + 5)}Q${n(cx + jaw)} ${n(low[1] + 5)} ${n(b[0])} ${n(b[1])}Z" fill="#dadddd"/>`;
  if (o > 0.4)
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - jaw)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + jaw)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] - 2)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#54201f"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="${n(7 * wide)}" ry="${n(o * 0.42)}" fill="#ee918a"/></g>`;
  if (p.tongue > 0.03) {
    const k = clamp(p.tongue),
      sw = lag.own[1] * 0.25 + p.wag,
      x0 = cx + 2.2,
      y0 = mid[1] + 1.6 + o * 0.5,
      x1 = x0 + 1.6 + sw,
      y1 = low[1] + 3 + 7.5 * k;
    muz += `<path d="M${n(x0 - 4.4)} ${n(y0)}C${n(x0 - 5)} ${n(y1 - 5)} ${n(x1 - 5)} ${n(y1)} ${n(x1)} ${n(y1)}C${n(x1 + 5)} ${n(y1)} ${n(x0 + 5)} ${n(y1 - 5)} ${n(x0 + 4.4)} ${n(y0)}Z" fill="#ee8f8b" stroke="#c96a68" stroke-width=".8"/><path d="M${n(x0)} ${n(y0 + 1)}Q${n(x0 + 0.2)} ${n((y0 + y1) / 2)} ${n(x1)} ${n(y1 - 3)}" stroke="#d4736f" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  }
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7,
      f = [root[i], root[j], front[j], front[i]];
    if (area(f) > 0) muz += facet(f, SKIN[i]);
  }
  const tip = M(0, -11.4, 37);
  for (let i = 0; i < 7; i++) {
    const f = [front[i], front[(i + 1) % 7], tip];
    if (area(f) > 0) muz += facet(f, WHITE);
  }
  for (const d of [-1, 1]) {
    const e = end(d),
      m = M(d * 6 * wide, -1.6 + g * 0.4, 32);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  const rim = [
      [-7, -19],
      [0, -20.8],
      [7, -19],
      [4.6, -13.4],
      [0, -11.4],
      [-4.6, -13.4],
    ].map(([x, y]) => M(x, y, 36.5)),
    top = M(0, -16.8, 41),
    foot = M(0, -11.4, 37);
  muz +=
    `<path d="M${n(foot[0])} ${n(foot[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LINE}" stroke-width="1.6"/>` +
    rim.map((v, i) => facet([v, rim[(i + 1) % 6], top], NOSE)).join("");
  const wet = M(-2.2, -18.2, 40);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="2.1" ry="1" fill="#fff" opacity=".6" transform="rotate(-10 ${n(wet[0])} ${n(wet[1])})"/>`;

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -55, -6], tip: 9, lean: -4, wide: 0.88, brim: 32 },
      eyes: {
        x: 16.4,
        y: [-31, -31],
        z: 20.5,
        r: 10.6,
        bend: 0.42,
        arm: [
          [27, -2, 14],
          [33.5, -3.6, 5],
          [37.5, -5, -5],
          [39.5, -5, -13],
        ],
        bridge: [
          [6, -2.4, 24],
          [2.6, -4.2, 25],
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
    mane: beard,
    chin,
    headAt: place(p.roll),
    skull: shape(skull),
    body:
      ht.behind +
      ears.map((e) => e.svg).join("") +
      mane +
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

export const WOLF: Animal<WolfPose> = {
  rest: REST,
  acts: WOLF_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.05 - by.yaw * 0.05 - by.x * 0.06, stiff: 190, calm: 11 },
    { push: (by: Held) => -by.yaw * 0.16 - by.x * 0.3 - by.roll * 0.22, stiff: 90, calm: 5 },
    { push: (by: Held) => -by.yaw * 0.08 - by.x * 0.14 - by.roll * 0.1, stiff: 85, calm: 6 },
  ],
  // it draws in all the air it has, and lets it go the way it howls: head up, lips round
  blowing: (b) => ({
    pitch: 5 * b.inhale + 3 * b.breath - 5 * b.worried,
    y: 3 * b.breath - 4 * b.inhale,
    nose: 0.3 * b.inhale,
    howl: b.breath,
    earL: 14 + 16 * b.breath + 30 * b.worried - 6 * b.startled,
    earR: 14 + 16 * b.breath + 30 * b.worried - 6 * b.startled,
    turnL: 6 + 26 * b.worried,
    turnR: 6 + 26 * b.worried,
    ruff: 0.5 * b.inhale + 0.8 * b.startled,
    mouth: 0.35 * b.breath + 0.45 * b.startled + 0.4 * b.glad,
    tongue: 0.7 * b.glad,
    grin: 0.8 - 1.2 * b.worried + 0.6 * b.glad,
    lidL: Math.max(b.blink, 0.12 * b.breath, 0.08 * b.worried),
    lidR: Math.max(b.blink, 0.12 * b.breath, 0.08 * b.worried),
    lean: 1.6 * b.worried + 1.6 * b.breath,
    lookY: -0.6 * (1 - b.glad),
    eyes: 1 + 0.16 * b.startled,
    pupil: 0.62 + 0.38 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.3 + 0.5 * b.glad,
  }),
};
