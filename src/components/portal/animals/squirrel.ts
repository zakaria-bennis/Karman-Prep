// The squirrel, drawn from a pose. Its own anatomy: a small round head with great eyes in pale rings, ears that end in long
// tufts, two front teeth that are never quite put away, and cheeks that fill, each by itself. It carries its acorn in its
// teeth. It never glides anywhere: it darts, stops dead, and chatters.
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
import { SQUIRREL_ACTS } from "./squirrelActs";

export type SquirrelPose = Held & {
  /** Each ear: degrees out from straight up, and how far its cup is turned to the side. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  /** Each cheek, 0 empty to 1 full. */
  cheekL: number;
  cheekR: number;
  /** The acorn in its teeth, 0 to 1, and how far it has fallen from them. */
  nut: number;
  fall: number;
  nose: number;
  wag: number;
  /** Its tufts and fur standing out. */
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
const REST: SquirrelPose = {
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
  earL: 13,
  earR: 13,
  turnL: 12,
  turnR: 12,
  cheekL: 0,
  cheekR: 0,
  nut: 0,
  fall: 0,
  nose: 0,
  wag: 0,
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

const FUR: Tones = ["#7a3a1c", "#b0623a", "#d38d63"],
  DEEP: Tones = ["#642d14", "#924c2a", "#b56f49"],
  CREAM: Tones = ["#d6b98f", "#f9ead0", "#fffaf0"],
  TUFT: Tones = ["#4a2210", "#743a1e", "#985735"],
  NOSE: Tones = ["#3d1f0c", "#6a3a18", "#a0683a"];
const EAR = { fur: FUR, inner: ["#b98a5e", "#e8c79c", "#f7dfbd"] as Tones, tip: TUFT, back: DEEP },
  WIDE = [6.2, 8.6, 7.6, 4.6, 0.8] as const;
const CAP: Tones = ["#56310f", "#80501f", "#ab7a40"],
  SCALE: Tones = ["#6d4018", "#99652b", "#c3904f"],
  NUT: Tones = ["#a8641b", "#dc9a40", "#f8cd84"];
const LINE = "#6a3a18",
  NONE: Worn = { behind: "", front: "", shade: "" };
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
const ROOT = [
    [-5, -22.5],
    [5, -22.5],
    [10.5, -14],
    [8, -5.6],
    [0, -3.4],
    [-8, -5.6],
    [-10.5, -14],
  ] as const,
  FRONT = [
    [-3, -19.4],
    [3, -19.4],
    [6, -14],
    [4.4, -9.2],
    [0, -8],
    [-4.4, -9.2],
    [-6, -14],
  ] as const;

function draw(
  p: SquirrelPose,
  lag: Lag,
  worn: Solids,
  id: string,
  { head: hatted }: Has = {}
): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    P = (x: number, y: number, z: number) => turn([x, y, z]),
    jaw = p.mouth * 5;
  const T = P(0, -57, -5),
    D = P(p.wag, 5 + jaw, 12),
    F = P(0, -46, 17),
    R = P(0, -24, 23);
  const side = (d: number) => ({
    A: P(d * 19, -54, -5),
    S: P(d * 33.5, -42, -4),
    B: P(d * 13, -43, 17),
    E: P(d * 19, -25, 19),
    K: P(d * 38, -23, 0),
    J: P(d * 24, 0 + jaw * 0.4, 8),
    H: P(d * 32, -44, -26),
    G: P(d * 30, -8, -22),
  });
  const L = side(-1),
    Q = side(1),
    skull = hull([T, D, L.A, L.S, L.K, L.J, L.H, L.G, Q.A, Q.S, Q.K, Q.J, Q.H, Q.G]);
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");

  // ---- ears, with their tufts, and the fur at its cheeks
  const ears = [-1, 1].map((d) => {
    const root: V3 = [d * (hatted ? 27 : 20), hatted ? -45 : -51, -6],
      out = (d < 0 ? p.earL : p.earR) + (hatted ? 26 : 0),
      swing = lag.own[0] * 0.9,
      ear = leafEar(
        turn,
        d,
        root,
        26,
        WIDE,
        { out, turned: d < 0 ? p.turnL : p.turnR, fold: 0, swing },
        EAR
      );
    const a = out * RAD + swing * RAD * d * 0.75,
      along = (k: number, off: number, z = -8): V3 =>
        turn([
          root[0] + d * (Math.sin(a) * k + Math.cos(a) * off),
          root[1] - Math.cos(a) * k + Math.sin(a) * off,
          z,
        ]);
    let tuft = "";
    for (const [b0, b1, end, lean] of [
      [-6.5, 0.5, 32, -4.6],
      [-0.5, 6.5, 33, 5.2],
      [-4.4, 4.4, 38, 0.3],
    ] as const) {
      const e = along(end + p.fluff * 6, lean * (1 + p.fluff * 0.5) + lag.own[1] * 0.1, -9),
        m = along(15, (b0 + b1) / 2);
      tuft += facet([along(15, b0), e, m], TUFT) + facet([m, e, along(15, b1)], TUFT);
    }
    return { svg: tuft + ear.svg, z: ear.z };
  });
  let fur = "";
  for (const d of [-1, 1])
    for (const [a, b, x, y] of [
      [P(d * 34, -39, -5), P(d * 37.5, -27, -3), 42.5, -27],
      [P(d * 36, -30, -4), P(d * 36, -17, -3), 43.5, -14],
    ] as const) {
      const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        q = P(d * x + lag.own[1] * 0.08, y, -6),
        k = 0.9 + p.fluff,
        e: V3 = [m[0] + (q[0] - m[0]) * k, m[1] + (q[1] - m[1]) * k, q[2]];
      fur += facet([a, m, e], FUR) + facet([m, b, e], DEEP);
    }

  // ---- the head
  let head = `<path d="${shape(skull)}" fill="${DEEP[1]}" stroke="${DEEP[1]}" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const [d, q] of [
    [-1, L],
    [1, Q],
  ] as const)
    head +=
      seen(d, [T, q.A, q.B, F], FUR) +
      seen(d, [q.A, q.S, q.B], FUR) +
      seen(d, [q.S, q.E, q.B], FUR) +
      seen(d, [q.S, q.K, q.E], FUR) +
      seen(d, [F, q.B, q.E, R], FUR) +
      seen(d, [q.K, q.J, q.E], FUR) +
      seen(d, [q.E, q.J, R], CREAM) +
      seen(d, [q.J, D, R], CREAM);

  // ---- its cheeks, each a pouch
  let cheeks = "",
    blush = "",
    bshade = "";
  for (const d of p.yaw > 0 ? [-1, 1] : [1, -1]) {
    const c = d < 0 ? p.cheekL : p.cheekR,
      k = 1 + c * 0.42,
      at = (r: number, z: number, t: number) =>
        P(
          d * (20.5 + c * 5) + Math.cos(t) * 13.2 * r * k,
          -9.6 + c * 0.6 + Math.sin(t) * 11.4 * r * k,
          z
        ),
      N = 10;
    const ring = Array.from({ length: N }, (_, i) => at(1, 9, (i / N) * Math.PI * 2)),
      mid = Array.from({ length: N }, (_, i) =>
        at(0.64, 17.5 + c * 5, ((i + 0.5) / N) * Math.PI * 2)
      ),
      top = P(d * (20.5 + c * 4), -10.6, 21 + c * 7.5);
    bshade += `<path d="${shape(hull(ring).map(([x, y]) => [x, y + 2.6] as V2))}" fill="#5c2c08" opacity="${n(0.12 + 0.12 * clamp(c))}"/>`;
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      for (const f of [
        [ring[i], ring[j], mid[i]],
        [ring[j], mid[j], mid[i]],
        [mid[i], mid[j], top],
      ])
        if (area(f) > 0) cheeks += facet(f, CREAM);
    }
    if (p.blush > 0.02) {
      const [x, y, z] = P(d * (26 + c * 6), -13, 17 + c * 5);
      if (z > -4)
        cheeks += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(6 * clamp(Math.cos((p.yaw + d * 30) * RAD) / Math.cos(30 * RAD), 0.2, 1.1))}" ry="3.6" fill="#f28a72" opacity="${n(p.blush * 0.55)}"/>`;
    }
  }

  // ---- the eyes, large, in pale rings
  let eyes = "";
  for (const d of [-1, 1]) {
    const at = P(d * 17, -32, 18),
      turned = clamp(Math.cos((p.yaw + d * 26) * RAD) / Math.cos(26 * RAD), 0.2, 1.06);
    blush += `<ellipse cx="${n(at[0])}" cy="${n(at[1])}" rx="${n(9.6 * p.eyes * turned)}" ry="${n(10.4 * p.eyes)}" fill="#f7dcb2" opacity=".85"/>`;
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      7 * p.eyes,
      8 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      ["#d79a6f", "#dda67d", "#8a4a14"]
    );
  }

  // ---- the muzzle, small and pointed; the mouth, its two teeth, and what it holds in them
  const M = (x: number, y: number, z: number) => {
    const far = (z - 20) / 12;
    return P(x + p.wag * 4 * far, y - p.nose * 3 * far, z);
  };
  const root = ROOT.map(([x, y]) => M(x, y, 20)),
    front = FRONT.map(([x, y]) => M(x, y, 30)),
    face = M(0, -14, 31.5),
    o = clamp(p.mouth) * 11,
    g = p.grin,
    mid = M(0, -7.6, 29.5),
    low = M(p.wag * 0.5, -5 + o, 24),
    end = (d: number): V3 => M(d * (8.6 + g * 1.6), -5.6 - g * 2.4, 25);
  const a = end(-1),
    b = end(1),
    cx = low[0];
  let muz = `<path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 8.5)} ${n(low[1] + 4.4)} ${n(cx)} ${n(low[1] + 4.4)}Q${n(cx + 8.5)} ${n(low[1] + 4.4)} ${n(b[0])} ${n(b[1])}Z" fill="#ecd5ae"/>`;
  if (o > 0.4)
    muz += `<clipPath id="${id}in"><path d="M${n(a[0])} ${n(a[1])}Q${n(cx - 7.6)} ${n(low[1])} ${n(cx)} ${n(low[1])}Q${n(cx + 7.6)} ${n(low[1])} ${n(b[0])} ${n(b[1])}Q${n(mid[0])} ${n(mid[1] - 2)} ${n(a[0])} ${n(a[1])}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(a[0] - 3)} ${n(a[1] - 9)}H${n(b[0] + 3)}V${n(low[1] + 3)}H${n(a[0] - 3)}Z" fill="#6b2620"/><ellipse cx="${n(cx)}" cy="${n(low[1])}" rx="5.4" ry="${n(o * 0.42)}" fill="#ee918a"/></g>`;
  if (p.nut > 0.12) {
    const s = p.nut,
      y0 = -7.4 + p.fall,
      N = 10,
      at = (r: number, y: number, i: number) => {
        const t = ((i + 0.5) / N) * Math.PI * 2;
        return M(Math.sin(t) * r * s, y0 + y * s, 31 + Math.cos(t) * r * s);
      };
    let acorn = "";
    // a plump nut with a little point, and over it a wide cap of rough scales, dark and light by turns
    for (const [r0, y1, r1, y2, tones, turn] of [
      [8.6, 7.6, 9.1, 11, NUT, 0],
      [9.1, 11, 7.8, 15.2, NUT, 0],
      [7.8, 15.2, 3.6, 18.6, NUT, 0],
      [3.6, 18.6, 1, 19.6, NUT, 0],
      [1, 19.6, 0.1, 21.8, CAP, 0],
      [2, 0, 7.4, 1.8, CAP, 0],
      [7.4, 1.8, 10.2, 4.8, CAP, 1],
      [10.2, 4.8, 9.4, 8.2, CAP, 0],
    ] as const)
      for (let i = 0; i < N; i++) {
        const f = [at(r0, y1, i), at(r0, y1, i + 1), at(r1, y2, i + 1), at(r1, y2, i)];
        if (area(f) > 0) acorn += facet(f, tones === CAP && (i + turn) % 2 ? SCALE : tones);
      }
    const gleam = [at(6.4, 10.2, 8.3), at(6.4, 10.2, 8.9), at(5.4, 14.4, 8.8), at(5.6, 14, 8.4)];
    acorn += `<path d="${shape(gleam)}" fill="#fff3d6" opacity=".55"/>`;
    muz += `<g opacity="${n(clamp(1.6 - p.fall / 34))}">${acorn}</g>`;
  }
  const show = 0.75 + clamp(p.mouth * 1.6 + p.nut * 0.7) * 0.45,
    tooth = (d: number) => {
      const u = M(d * 2.3, -7.8, 29),
        w = 2.15,
        h = 5.2 * show;
      return `<path d="M${n(u[0] - w)} ${n(u[1])}H${n(u[0] + w)}V${n(u[1] + h - 0.8)}Q${n(u[0] + w)} ${n(u[1] + h)} ${n(u[0] + w - 0.9)} ${n(u[1] + h)}H${n(u[0] - w + 0.9)}Q${n(u[0] - w)} ${n(u[1] + h)} ${n(u[0] - w)} ${n(u[1] + h - 0.8)}Z" fill="#fffdf6" stroke="#d3bd97" stroke-width=".7"/>`;
    };
  for (let i = 0; i < 7; i++) {
    const j = (i + 1) % 7,
      f = [root[i], root[j], front[j], front[i]];
    if (area(f) > 0) muz += facet(f, CREAM);
  }
  for (let i = 0; i < 7; i++) {
    const f = [front[i], front[(i + 1) % 7], face];
    if (area(f) > 0) muz += facet(f, CREAM);
  }
  muz += tooth(-1) + tooth(1);
  for (const d of [-1, 1]) {
    const e = end(d),
      m = M(d * 4.6, -4.4 + g * 0.5, 28.5);
    muz += `<path d="M${n(mid[0])} ${n(mid[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LINE}" stroke-width="1.8" stroke-linecap="round"/>`;
  }
  const rim = [
      [-4.8, -19.4],
      [0, -21],
      [4.8, -19.4],
      [2.6, -15.4],
      [0, -14],
      [-2.6, -15.4],
    ].map(([x, y]) => M(x, y, 30.6)),
    tip = M(0, -18, 34.4),
    foot = M(0, -14, 31.4);
  muz +=
    `<path d="M${n(foot[0])} ${n(foot[1])}L${n(mid[0])} ${n(mid[1])}" stroke="${LINE}" stroke-width="1.6"/>` +
    rim.map((v, i) => facet([v, rim[(i + 1) % 6], tip], NOSE)).join("");
  const wet = M(-1.6, -19, 33.4);
  muz += `<ellipse cx="${n(wet[0])}" cy="${n(wet[1])}" rx="1.6" ry=".8" fill="#fff" opacity=".65"/>`;

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -54, -5], tip: 9, lean: -5, wide: 0.86, brim: 31 },
      eyes: {
        x: 17,
        y: [-32, -32],
        z: 24.5,
        r: 11.6,
        bend: 0.42,
        arm: [
          [28, -2, 18],
          [32.5, -3, 9],
          [36.5, -4, -1],
          [37.5, -4, -11],
        ],
        bridge: [
          [5.6, -2.8, 27],
          [2.2, -5.4, 27.6],
        ],
      },
      neck: { wide: 28, deep: 22, y: 9 },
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
      inside(blush + bshade) +
      inside(gl.shade) +
      eyes +
      cheeks +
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

export const SQUIRREL: Animal<SquirrelPose> = {
  rest: REST,
  acts: SQUIRREL_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [
    { push: (by: Held) => -by.roll * 0.07 - by.yaw * 0.05 - by.x * 0.08, stiff: 260, calm: 10 },
    { push: (by: Held) => -by.yaw * 0.1 - by.x * 0.16 - by.roll * 0.1, stiff: 210, calm: 8 },
  ],
  // both cheeks filled to the very edge, and emptied
  blowing: (b) => ({
    cheekL: 1.1 * b.inhale + 0.3 * b.breath,
    cheekR: 1.1 * b.inhale + 0.3 * b.breath,
    pitch: 6 * b.inhale - 11 * b.breath - 4 * b.worried,
    y: 4 * b.breath - 3 * b.inhale,
    earL: 13 + 34 * b.breath + 44 * b.worried - 8 * b.startled,
    earR: 13 + 34 * b.breath + 44 * b.worried - 8 * b.startled,
    fluff: 0.9 * b.startled,
    mouth: 0.3 * b.breath + 0.6 * b.startled + 0.3 * b.glad,
    grin: 1 - 1.6 * b.worried - 1.4 * b.breath + 0.4 * b.glad,
    lidL: Math.max(b.blink, 0.35 * b.breath, 0.16 * b.worried),
    lidR: Math.max(b.blink, 0.35 * b.breath, 0.16 * b.worried),
    lean: 1.5 * b.worried,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.16 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.5 + 0.5 * b.glad,
  }),
};
