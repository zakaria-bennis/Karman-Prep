// The rabbit, drawn from a pose. Its own anatomy: two long ears, each a cup on a stalk that turns toward a sound, folds over
// and lies flat by itself; a nose that is hardly ever still; a split lip over two teeth, round cheeks and whiskers. Its ears
// say almost everything. When something is put on its head they lean out to the sides and make room.
import { leafEar } from "./ear";
import { furEye } from "./eye";
import type { Animal, Drawn, Fit, Has, Held, Lag, Solids, Worn } from "./kinds";
import { RABBIT_ACTS } from "./rabbitActs";
import {
  RAD,
  clamp,
  facet,
  flat,
  hull,
  line,
  n,
  planeOf,
  shape,
  turning,
  type Tones,
  type V2,
  type V3,
} from "./solid";

export type RabbitPose = Held & {
  /** Each ear: degrees outward from where it stands; turned on its stalk (0 its cup to us, 90 to the side); folded, 0 to 1. */
  earL: number;
  earR: number;
  turnL: number;
  turnR: number;
  foldL: number;
  foldR: number;
  /** How tall the ears stand. */
  tall: number;
  /** The nose, up is more; the cheeks, full is more. */
  nose: number;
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
const REST: RabbitPose = {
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
  tall: 1,
  nose: 0,
  puff: 0,
  mouth: 0,
  grin: 0.4,
  lookX: 0,
  lookY: 0,
  lean: 0,
  low: 0,
  eyes: 1,
  blush: 0.55,
};

const FUR: Tones = ["#a99b86", "#e2d8c9", "#fffdf8"],
  TAN: Tones = ["#9f8a6e", "#d2bfa5", "#eee0cb"],
  WHITE: Tones = ["#c9bfae", "#f6f1e8", "#ffffff"],
  PINK: Tones = ["#c27a74", "#efb0a8", "#ffd8d1"],
  BACK: Tones = ["#8f7f69", "#c9bba6", "#efe6d8"];
const LIP = "#7a5a4a";
const NONE: Worn = { behind: "", front: "", shade: "" };
const area = (pts: readonly V3[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
/** How wide an ear is along its length. */
const WIDE = [4.6, 7.6, 9.2, 9, 6.6, 0.4],
  EAR = { fur: FUR, inner: PINK, tip: TAN, back: BACK };

function draw(
  p: RabbitPose,
  lag: Lag,
  worn: Solids,
  id: string,
  { head: hatted }: Has = {}
): Drawn {
  const turn = turning(p.yaw, p.pitch, -18),
    fat = 1 + p.puff * 0.09,
    P = (x: number, y: number, z: number) => turn([x, y, z]);
  // ---- the points of the head
  const T = P(0, -58, -5),
    back = P(0, -52, -30),
    D = P(0, 9 + p.mouth * 5, 9),
    C = P(0, -45, 15),
    N = P(0, -20.5, 25);
  const side = (d: number) => ({
    A: P(d * 23, -54, -2),
    S: P(d * 37 * fat, -34, -8),
    J: P(d * 28 * fat, 0.5 + p.mouth * 2, 0),
    K: P(d * 24 * fat, -13, 15),
    B: P(d * 16, -45, 12),
    E: P(d * 31, -29, 6),
    H: P(d * 28, -42, -28),
    G: P(d * 24, -12, -24),
  });
  const L = side(-1),
    Q = side(1);
  const skull = hull([T, back, D, L.A, L.S, L.J, L.H, L.G, Q.A, Q.S, Q.J, Q.H, Q.G, L.K, Q.K]);
  // ---- the ears
  const ear = (d: number) =>
    leafEar(
      turn,
      d,
      [d * (hatted ? 22 : 16), -52, -7],
      56 * p.tall,
      WIDE,
      {
        out: 9 + (d < 0 ? p.earL : p.earR) + (hatted ? 15 : 0),
        turned: d < 0 ? p.turnL : p.turnR,
        fold: d < 0 ? p.foldL : p.foldR,
        swing: lag.own[d < 0 ? 0 : 1],
      },
      EAR
    );
  const ears = [ear(-1), ear(1)];
  // ---- the head
  let head = `<path d="${shape(skull)}" fill="#b3a68f" stroke="#b3a68f" stroke-width=".3" stroke-linejoin="round"/>`;
  const seen = (d: number, pts: V3[], tones: Tones) => (d * area(pts) > 0 ? facet(pts, tones) : "");
  for (const [d, q] of [
    [-1, L],
    [1, Q],
  ] as const) {
    head +=
      seen(d, [T, q.A, q.B, C], FUR) +
      seen(d, [q.A, q.S, q.E, q.B], TAN) +
      seen(d, [q.S, q.J, q.K, q.E], FUR) +
      seen(d, [q.E, q.K, N, q.B], FUR) +
      seen(d, [C, q.B, N], WHITE) +
      seen(d, [q.J, D, q.K], WHITE) +
      seen(d, [q.K, D, N], WHITE);
    // loose fur at its cheeks
    for (const [y0, y1, o] of [
      [-22, -13, 3.6],
      [-13, -4.5, 4.2],
    ] as const) {
      const at = (y: number, k = 0) =>
        P(d * ((37 - (9 * (y + 34)) / 34.5) * fat + k), y + k * 0.55, -7 + (8 * (y + 34)) / 34.5);
      head += facet([at(y0), at(y1), at(y1 - 1.6, o * (1 + p.puff * 0.5))], FUR);
    }
  }
  // the tuft between its ears
  const tuft = hatted
    ? ""
    : facet([P(-7, -57, 0), P(-1.5, -66, 4), P(0, -54, 7)], FUR) +
      facet([P(7, -57, 0), P(4, -64, 4), P(0, -54, 7)], FUR) +
      facet([P(-3.6, -56, 5), P(1.4, -68.5, 6), P(4, -55.5, 5)], WHITE);

  // ---- the eyes, set a little to the sides
  let eyes = "",
    blush = "";
  for (const d of [-1, 1]) {
    const at = P(d * 17.6, -28.5, 13.5),
      turned = clamp(Math.cos((p.yaw + d * 26) * RAD) / Math.cos(26 * RAD), 0.22, 1.08);
    eyes += flat(
      Array.from({ length: 12 }, (_, i): V2 => {
        const a = (i / 12) * Math.PI * 2;
        return [at[0] + Math.cos(a) * 9.4 * turned * p.eyes, at[1] + Math.sin(a) * 10.4 * p.eyes];
      }),
      d < 0 ? "#fffaf0" : "#efe6d7"
    );
    eyes += furEye(
      `${id}eye${d}`,
      d,
      at,
      6.7 * p.eyes,
      7.9 * p.eyes,
      turned,
      { ...p, lid: d < 0 ? p.lidL : p.lidR },
      [d < 0 ? "#f7f1e7" : "#ebe2d4", d < 0 ? "#fbf7ef" : "#f1e9dc", "#a5631f"]
    );
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 25.5, -13.5, 12);
      blush += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(5.4 * turned)}" ry="3.2" fill="#F28B7E" opacity="${n(p.blush * 0.55)}"/>`;
    }
  }
  // ---- the muzzle: two soft pads, a nose that twitches, the split lip, two teeth
  const lift = p.nose * 1.6,
    o = clamp(p.mouth) * 9,
    g = p.grin;
  let muz = "";
  const lipY = -7.6 - lift * 0.4,
    end = (d: number): V3 => P(d * (7.6 + g * 1.6), lipY + 2.4 - g * 2.6, 22);
  if (o > 0.4) {
    const [ax, ay] = end(-1),
      [bx, by] = end(1),
      [cx, cy] = P(0, lipY + o + 2.6, 21);
    muz += `<clipPath id="${id}in"><path d="M${n(ax)} ${n(ay)}Q${n(cx - 7)} ${n(cy + 0.5)} ${n(cx)} ${n(cy + 0.6)}Q${n(cx + 7)} ${n(cy + 0.5)} ${n(bx)} ${n(by)}Z"/></clipPath><g clip-path="url(#${id}in)"><path d="M${n(ax - 3)} ${n(ay - 6)}H${n(bx + 3)}V${n(cy + 3)}H${n(ax - 3)}Z" fill="#6b2a2c"/><ellipse cx="${n(cx)}" cy="${n(cy)}" rx="5.4" ry="${n(o * 0.36)}" fill="#ef8d88"/></g>`;
  }
  const teeth = P(0, lipY + 1, 24.5),
    tw = 3.1 * clamp(Math.cos(p.yaw * RAD), 0.5, 1),
    tl = 4.4 + Math.min(o * 0.2, 1.6);
  muz += `<path d="M${n(teeth[0] - tw)} ${n(teeth[1] - 1)}h${n(tw * 2)}v${n(tl)}q0 1 -1 1h${n(-tw + 1.2)}l-.2 -.8l-.2 .8h${n(-tw + 1.2)}q-1 0 -1 -1Z" fill="#fffdf6" stroke="#bfb19c" stroke-width=".7"/><path d="M${n(teeth[0])} ${n(teeth[1])}v${n(tl - 0.6)}" stroke="#bfb19c" stroke-width=".7"/>`;
  for (const d of [-1, 1]) {
    const pad = Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2 + 0.2;
        return P(
          d * 6.6 + Math.cos(a) * 7.4,
          -11.4 - lift * 0.5 + Math.sin(a) * 5,
          21.5 - d * Math.cos(a) * 2.4
        );
      }),
      mid = P(d * 6, -12.4 - lift * 0.5, 26.5);
    muz += pad.map((v, i) => facet([v, pad[(i + 1) % 9], mid], WHITE)).join("");
    for (const [k, y] of [
      [0, -13.4],
      [1, -11.2],
      [2, -9],
    ] as const) {
      const r = P(d * 9.4, y - lift * 0.5, 24),
        e = P(d * (29 + k), y - 5.4 + k * 5 - lift * 1.6, 14),
        m = P(d * 19, y - 2.8 + k * 2 - lift, 21);
      muz += `<circle cx="${n(r[0])}" cy="${n(r[1])}" r=".65" fill="#b79f86"/><path d="M${n(r[0])} ${n(r[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="#fffaf0" stroke-width=".8" stroke-linecap="round" opacity=".8"/>`;
    }
    const e = end(d),
      c0 = P(0, lipY, 25),
      m = P(d * 4.6, lipY + 2.6 + g * 0.6, 24.4);
    muz += `<path d="M${n(c0[0])} ${n(c0[1])}Q${n(m[0])} ${n(m[1])} ${n(e[0])} ${n(e[1])}" fill="none" stroke="${LIP}" stroke-width="1.7" stroke-linecap="round"/>`;
  }
  const nt = P(0, -21.4 - lift, 25.6),
    nl = P(-5, -19.6 - lift, 24),
    nr = P(5, -19.6 - lift, 24),
    nb = P(0, -14.6 - lift, 28.4),
    nm = P(0, -18.4 - lift, 28.6),
    lipTop = P(0, lipY, 25);
  muz +=
    `<path d="${line([nb, lipTop])}" stroke="${LIP}" stroke-width="1.6" stroke-linecap="round"/>` +
    facet([nt, nl, nm], PINK) +
    facet([nt, nr, nm], PINK) +
    facet([nl, nb, nm], ["#a35a55", "#dd8f88", "#f2b1a8"]) +
    facet([nr, nb, nm], ["#a35a55", "#d08079", "#e9a39a"]);

  // ---- what it wears
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    fit: Fit = {
      hat: { at: [0, -55.5, -3], tip: 9, lean: -3, wide: 0.82, brim: 33 },
      eyes: {
        x: 17.6,
        y: [-28.5, -28.5],
        z: 20.5,
        r: 11.6,
        bend: 0.46,
        arm: [
          [28.6, -2.6, 14.6],
          [33.6, -4.4, 6],
          [37.6, -6, -6],
          [38.6, -5, -16],
        ],
        bridge: [
          [7, -2.4, 24.6],
          [2.6, -5, 25.6],
        ],
      },
      neck: { wide: 28, deep: 21, y: 11 },
    };
  const on = { turn, neck, yaw: p.yaw, lag, id, fit },
    h = worn.head?.(on) ?? NONE,
    gl = worn.eyes?.(on) ?? NONE,
    sc = worn.neck?.(on) ?? NONE;
  const place = (roll: number, k = 1, middle = 0) =>
    `translate(${n(p.x)} ${n(p.y)}) rotate(${n(roll)} 0 ${middle}) translate(0 9) scale(${n(p.size * (1 + (p.sx - 1) * k))} ${n(p.size * (1 + (p.sy - 1) * k))}) translate(0 -9)`;
  const chin = shape(hull([L.S, L.J, D, Q.J, Q.S, T]).map(([x, y]) => [x * 1.02, y + 4.4] as V2)),
    inside = (svg: string) => svg && `<g clip-path="url(#${id}skull)">${svg}</g>`;
  // an ear that has folded forward falls before the face
  const behind = ears
      .filter((e) => e.z <= 6)
      .map((e) => e.svg)
      .join(""),
    before = ears
      .filter((e) => e.z > 6)
      .map((e) => e.svg)
      .join("");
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
      behind +
      head +
      inside(blush) +
      inside(gl.shade) +
      eyes +
      muz +
      tuft +
      inside(h.shade),
    over: before,
    eyes: gl.front,
    hat: h.front,
    plane: {
      head: planeOf(turn, 5),
      eyes: planeOf(turn, 18),
      side: planeOf(turn, 4),
      neck: planeOf(neck, 14),
    },
  };
}
export const RABBIT: Animal<RabbitPose> = {
  rest: REST,
  acts: RABBIT_ACTS,
  draw,
  order: ["eyes", "side", "over", "head"],
  loose: [-1, 1].map(() => ({
    push: (by: Held) => -by.roll * 0.05 - by.yaw * 0.04 - by.x * 0.06,
    stiff: 130,
    calm: 8,
  })),
  // its cheeks fill, its ears lie back out of the wind it makes, and its nose does the rest
  blowing: (b) => ({
    puff: 1.8 * b.inhale + 0.4 * b.breath,
    pitch: 5 * b.inhale - 12 * b.breath - 5 * b.worried,
    y: 3 * b.breath,
    earL: 34 * b.breath + 22 * b.worried - 6 * b.startled,
    earR: 34 * b.breath + 22 * b.worried - 6 * b.startled,
    tall: 1 + 0.12 * b.startled,
    nose: b.inhale + 0.5 * b.startled,
    mouth: 0.28 * b.breath + 0.6 * b.startled + 0.3 * b.glad,
    grin: 0.4 - 0.9 * b.worried - 0.8 * b.breath + 0.6 * b.glad,
    lidL: Math.max(b.blink, 0.35 * b.breath, 0.22 * b.worried),
    lidR: Math.max(b.blink, 0.35 * b.breath, 0.22 * b.worried),
    lean: 1.5 * b.worried,
    lookY: -0.7 * (1 - b.glad),
    eyes: 1 + 0.14 * b.startled,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: 0.55 + 0.45 * b.glad,
  }),
};
