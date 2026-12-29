// The otter, drawn from a pose. Its own anatomy: a flat, wide head made for water, tiny ears low at its sides, a broad nose,
// and two fat pads full of stiff whiskers. It feels the world with those whiskers: they spread forward to touch, lie back in
// the water, and droop. It bobs, pops up, squeaks, rolls a pebble from cheek to cheek, and blows bubbles.
import { roundEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
import { OTTER_ACTS } from "./otterActs";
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

export type OtterPose = Held & {
  /** Each side's whiskers: -1 laid back along the cheek, 0 at rest, 1 spread forward to feel. And how far they hang. */
  fanL: number;
  fanR: number;
  droop: number;
  /** The pads: full of air (0 to 1), and the pebble in its cheek, -1 its left on our left to 1. */
  puff: number;
  pebble: number;
  stone: number;
  nose: number;
  wag: number;
  reach: number;
  /** A bubble at its lips, 0 to 1. */
  bubble: number;
  /** Its fur wet and standing in points. */
  wet: number;
  earL: number;
  earR: number;
  mouth: number;
  grin: number;
  lookX: number;
  lookY: number;
  lean: number;
  low: number;
  eyes: number;
  blush: number;
};
const REST: OtterPose = {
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
  fanL: 0,
  fanR: 0,
  droop: 0,
  puff: 0,
  pebble: 0,
  stone: 0,
  nose: 0,
  wag: 0,
  reach: 0,
  bubble: 0,
  wet: 0,
  earL: 0,
  earR: 0,
  mouth: 0,
  grin: 1,
  lookX: 0,
  lookY: 0,
  lean: 0,
  low: 0,
  eyes: 1,
  blush: 0.5,
};

const FUR: Tones = ["#5d4230", "#94704f", "#bf9b78"],
  DEEP: Tones = ["#4c3526", "#79593f", "#9c7a5b"],
  CREAM: Tones = ["#c9ad88", "#f1e1c6", "#fff6e4"],
  NOSE: Tones = ["#140d09", "#33241a", "#745d4c"];
const EAR = { fur: FUR, inner: ["#3a271a", "#5b4030", "#77573f"] as Tones, back: DEEP };
const LINE = "#5a4130",
  NONE: Worn = { behind: "", front: "", shade: "" };
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
/** Where each whisker leaves its pad, how long it is, and how steeply it goes up or down. */
const WHISKERS = [
  [8, -11, 27, -0.34],
  [11.5, -9.4, 34, -0.16],
  [13.4, -6.4, 37, 0.03],
  [12, -3.4, 34, 0.22],
  [8.6, -1.4, 26, 0.42],
] as const;

function draw(p: OtterPose, lag: Lag, worn: Solids, id: string, { head: hatted }: Has = {}): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    jaw = p.mouth * 6;
  const T = P(0, -53, -5),
    D = P(p.wag, 3.6 + jaw, 13),
    F = P(0, -42, 16),
    R = P(0, -23, 23);
  const side = (d: number) => {
    const full = p.stone * Math.max(0, p.pebble * d) * 4 + p.puff * 2.5;
    return {
      A: P(d * 21, -50.5, -5),
      S: P(d * 38, -37.5, -5),
      B: P(d * 15, -39, 16),
      E: P(d * 20, -23.5, 19),
      K: P(d * 45, -18, -1),
      W: P(d * (33.5 + full), -11, 10 + full * 0.5),
      J: P(d * (25 + full), -1 + jaw * 0.4, 9),
      H: P(d * 36, -38, -28),
      G: P(d * 34, -8, -24),
    };
  };
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, L.A, L.S, L.K, L.W, L.J, L.H, L.G, Q.A, Q.S, Q.K, Q.W, Q.J, Q.H, Q.G]);
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");

  // ---- its tiny ears, and its fur: sleek when dry, all points when wet
  const ears = [-1, 1].map((d) =>
    roundEar(
      turn,
      d,
      [d * (hatted ? 41 : 39), hatted ? -33 : -36, -8],
      9.4,
      5.4,
      { drop: 46 + (d < 0 ? p.earL : p.earR), turned: 14, swing: lag.own[0] * 0.4 },
      EAR
    )
  );
  let fur = "";
  for (const d of [-1, 1]) {
    const lock = (a: V3, b: V3, x: number, y: number, k: number) => {
      const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        q = P(d * x + lag.own[1] * 0.1, y, -6),
        out = 0.62 + p.wet * k * 0.42,
        tip: V3 = [m[0] + (q[0] - m[0]) * out, m[1] + (q[1] - m[1]) * out, q[2]];
      fur += facet([a, m, tip], FUR) + facet([m, b, tip], DEEP);
    };
    lock(P(d * 42, -28, -6), P(d * 44, -16, -4), 53, -17, 1);
    lock(P(d * 42, -20, -3), P(d * 34, -7, 0), 53, -6, 1.1);
    lock(P(d * 38, -12, -1), P(d * 23, -1, 6), 43, 5, 1);
  }
  let crest = "";
  if (!hatted)
    for (const [x, y, z, w, tx, h] of [
      [-6, -52, -1, 5, -10, 8],
      [2, -52.6, 1, 5, 3, 10],
      [9, -51.6, -1, 5, 14, 8],
    ] as const) {
      const k = 0.75 + p.wet * 0.7;
      crest +=
        facet([P(x - w, y + 4, z), P(tx, y - h * k, z - 2), P(x, y - 1, z + 2)], FUR) +
        facet([P(x, y - 1, z + 2), P(tx, y - h * k, z - 2), P(x + w, y + 4, z)], DEEP);
    }

  // ---- the head: brown above, pale from the cheeks down
  let head = `<path d="${shape(skull)}" fill="${DEEP[1]}" stroke="${DEEP[1]}" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const [d, q] of [
    [-1, L],
    [1, Q],
  ] as const)
    head +=
      seen(d, [T, q.A, q.B, F], FUR) +
      seen(d, [q.A, q.S, q.B], FUR) +
      seen(d, [q.S, q.E, q.B], FUR) +
      seen(d, [q.S, q.K, q.W, q.E], FUR) +
      seen(d, [F, q.B, q.E, R], FUR) +
      seen(d, [q.K, q.J, q.W], DEEP) +
      seen(d, [q.E, q.W, q.J, R], CREAM) +
      seen(d, [q.J, D, R], CREAM);

  // ---- the eyes: small and bright
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 18, -29.5, 18),
      turned = clamp(
        Math.cos(((p.yaw + d * 24) * Math.PI) / 180) / Math.cos((24 * Math.PI) / 180),
        0.2,
        1.08
      );
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      5.9 * p.eyes,
      6.5 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#b28f6c" : "#a07d5c", d < 0 ? "#b48f69" : "#96724f", "#7a5326"]
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 31, -15, 12);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(6 * turned)}" ry="3.6" fill="#f0897b" opacity="${n(p.blush * 0.5)}"/>`;
    }
  }

  // ---- the muzzle: chin and mouth, then the two pads over them, the nose, the whiskers
  const M = (x: number, y: number, z: number) => {
    const far = (z - 20) / 13;
    return P(x + p.wag * 4.5 * far, y - p.nose * 4 * far, z + p.reach * 5 * far);
  };
  const o = clamp(p.mouth) * 12,
    g = p.grin,
    mid = M(0, -4, 31),
    low = M(p.wag * 0.6, -0.6 + o, 24),
    end = (d: number): V3 => M(d * (12 + g * 2), -0.5 - g * 3, 25);
  const a = end(-1),
    b = end(1),
    cx = low[0];
  let muz = `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 11)} ${n(low[1] + 4)} ${n(cx)} ${n(low[1] + 4)}Q${n(cx + 11)} ${n(low[1] + 4)} ${n(b[0])} ${n(b[1])}Z" fill="#e4cda9"/>`;
  if (o > 0.4)
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 10)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + 10)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] - 2)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#5d2224"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="6.8" ry="${n(o * 0.44)}" fill="#ec8f8b"/></g>`;
  const back: string[] = ["", ""],
    hair: string[] = ["", ""];
  let pads = "",
    shade = "";
  for (const d of [-1, 1]) {
    const swell = 1 + p.puff * 0.24 + p.stone * Math.max(0, p.pebble * d) * 0.26,
      px = d * (8.4 + p.puff * 1.2),
      N = 8,
      i = d < 0 ? 0 : 1;
    const ring = Array.from({ length: N }, (_, j) => {
      const t = ((j + 0.5) / N) * Math.PI * 2;
      return M(px + Math.cos(t) * 11.8 * swell, -6.2 + Math.sin(t) * 8.4 * swell, 21);
    });
    const inner = Array.from({ length: N }, (_, j) => {
        const t = ((j + 0.5) / N) * Math.PI * 2;
        return M(
          px + Math.cos(t) * 7.2 * swell,
          -6.8 + Math.sin(t) * 5.2 * swell,
          30 + p.puff * 1.6
        );
      }),
      top = M(px - d, -7.4, 32.5 + p.puff * 2);
    shade += `<path d="${shape(hull(ring).map(([x, y]) => [x, y + 2.4] as V2))}" fill="#7a5636" opacity=".16"/>`;
    for (let j = 0; j < N; j++) {
      const f = [ring[j], ring[(j + 1) % N], inner[(j + 1) % N], inner[j]];
      if (area(f) > 0) pads += facet(f, CREAM);
    }
    for (let j = 0; j < N; j++) {
      const f = [inner[j], inner[(j + 1) % N], top];
      if (area(f) > 0) pads += facet(f, CREAM);
    }
    const fan = d < 0 ? p.fanL : p.fanR,
      phi = ((fan > 0 ? fan * 34 : fan * 52) * Math.PI) / 180;
    for (const [x, y, len, up] of WHISKERS) {
      const l = len * (0.9 + 0.1 * Math.abs(fan)),
        rise = up * (1 + (up < 0 ? -0.35 : 0.8) * Math.max(0, fan)) + p.droop * 0.42 + 0.06 * fan,
        from = M(px + d * (x - 8.4) * 0.8, y, 28.5),
        bend = lag.own[1] * 0.12;
      const far = M(
          px + d * (x - 8.4) * 0.8 + d * l * Math.cos(phi),
          y + rise * l,
          28.5 + l * Math.sin(phi) * 0.6 - 4
        ),
        half = M(
          px + d * (x - 8.4) * 0.8 + d * l * 0.52 * Math.cos(phi * 0.7),
          y + rise * l * 0.36 - 1.2,
          28.5 + l * 0.4 * Math.sin(phi) * 0.6
        );
      const line = `<path d="M${n(from[0])} ${n(from[1])}Q${n(half[0])} ${n(half[1])} ${n(far[0] + bend)} ${n(far[1] + lag.own[0] * 0.06)}"/>`;
      if (from[2] < -2 || p.yaw * d > 34) back[i] += line;
      else hair[i] += line;
      pads += `<circle cx="${n(from[0])}" cy="${n(from[1])}" r=".8" fill="#a98763"/>`;
    }
  }
  const strands = (s: string) =>
    s && `<g fill="none" stroke="#7d5f45" stroke-width="1.15" stroke-linecap="round">${s}</g>`;
  muz = shade + muz + pads;
  for (const d of [-1, 1]) {
    const e = end(d),
      m = M(d * 6, -0.4 + g * 0.5, 29.5);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LINE}" stroke-width="1.9" stroke-linecap="round"/>`;
  }
  const rim = [
      [-9, -17.4],
      [-4, -20.4],
      [4, -20.4],
      [9, -17.4],
      [5.4, -12.2],
      [0, -10.4],
      [-5.4, -12.2],
    ].map(([x, y]) => M(x, y, 30.5)),
    tip = M(0, -16.4, 36),
    foot = M(0, -10.4, 31.5);
  muz +=
    `<path d="M${n(foot[0])} ${n(foot[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LINE}" stroke-width="1.7"/>` +
    rim.map((v, i) => facet([v, rim[(i + 1) % 7], tip], NOSE)).join("");
  for (const d of [-1, 1]) {
    const q = M(d * 3.8, -14, 34);
    muz += `<ellipse cx="${n(q[0])}" cy="${n(q[1])}" rx="1.7" ry="1.1" fill="#0c0705"/>`;
  }
  const wet = M(-3.2, -18, 34.4);
  muz +=
    `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="2.8" ry="1.1" fill="#fff" opacity=".7" transform="rotate(-8 ${n(wet[0])} ${n(wet[1])})"/>` +
    strands(hair[0] + hair[1]);
  if (p.bubble > 0.02) {
    const r = 13 * p.bubble,
      at = M(1, 1 + r * 0.72, 32),
      bx = at[0],
      by = at[1];
    muz += `<circle cx="${n(bx)}" cy="${n(by)}" r="${n(r)}" fill="#cfeaf6" fill-opacity=".34" stroke="#d8f0fa" stroke-width="1.1" stroke-opacity=".9"/><path d="M${n(bx - r * 0.62)} ${n(by - r * 0.2)}Q${n(bx - r * 0.5)} ${n(by - r * 0.66)} ${n(bx - r * 0.06)} ${n(by - r * 0.7)}" fill="none" stroke="#fff" stroke-width="${n(0.8 + r * 0.09)}" stroke-linecap="round"/><path d="M${n(bx + r * 0.3)} ${n(by + r * 0.64)}Q${n(bx + r * 0.6)} ${n(by + r * 0.46)} ${n(bx + r * 0.68)} ${n(by + r * 0.12)}" fill="none" stroke="#f7c9dd" stroke-width="${n(0.6 + r * 0.05)}" stroke-linecap="round" opacity=".8"/>`;
  }

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -50, -5], tip: 9, lean: -5, wide: 0.92, brim: 34 },
      eyes: {
        x: 18,
        y: [-29.5, -29.5],
        z: 24,
        r: 11.2,
        bend: 0.4,
        arm: [
          [29, -2, 19],
          [35.5, -3, 10],
          [41, -4, -1],
          [43, -4, -12],
        ],
        bridge: [
          [6.8, -2.6, 26.5],
          [2.6, -5.4, 27],
        ],
      },
      neck: { wide: 31, deep: 23, y: 8 },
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
      strands(back[0] + back[1]) +
      ears.map((e) => e.svg).join("") +
      fur +
      crest +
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

export const OTTER: Animal<OtterPose> = {
  rest: REST,
  acts: OTTER_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.05 - by.y * 0.08 - by.x * 0.05, stiff: 190, calm: 9 },
    { push: (by: Held) => -by.yaw * 0.1 - by.x * 0.16 - by.roll * 0.12, stiff: 230, calm: 8 },
  ],
  // a long, careful breath into a bubble
  blowing: (b) => ({
    puff: 1.1 * b.inhale + 0.5 * b.breath,
    bubble: 0.9 * b.breath,
    reach: 0.6 * b.breath,
    pitch: 6 * b.inhale - 6 * b.breath - 4 * b.worried,
    y: 4 * b.breath - 3 * b.inhale,
    fanL: 0.7 * b.breath - 0.7 * b.inhale + b.startled,
    fanR: 0.7 * b.breath - 0.7 * b.inhale + b.startled,
    droop: 0.9 * b.worried,
    wet: 0.7 * b.startled,
    mouth: 0.14 * b.breath + 0.5 * b.startled + 0.3 * b.glad,
    grin: 1 - 1.6 * b.worried - 1.3 * b.breath + 0.4 * b.glad,
    lidL: Math.max(b.blink, 0.2 * b.breath, 0.2 * b.worried),
    lidR: Math.max(b.blink, 0.2 * b.breath, 0.2 * b.worried),
    lean: 1.5 * b.worried,
    lookY: -0.8 * (1 - b.glad),
    eyes: 1 + 0.2 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.5 + 0.5 * b.glad,
  }),
};
