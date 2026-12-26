// The owl, drawn from a pose. Its own anatomy: two great discs of feathers that lie back along each side of the face and
// gather light to eyes that never move, a hooked beak with a jaw under it, tufts that are feathers and not ears, a pale throat
// and an edge of loose feathers that stands out when it fluffs itself up. With eyes fixed in its head there is no "look left":
// it turns, tilts and bobs its whole head, lowers feathered lids and gives a slow blink.
import { full } from "./eye";
import type { Animal, Drawn, Fit, Held, Lag, Solids, Worn } from "./kinds";
import { OWL_ACTS } from "./owlActs";
import {
  RAD,
  clamp,
  facet,
  flat,
  hull,
  line,
  mix3,
  n,
  planeOf,
  shape,
  turning,
  type Tones,
  type V2,
  type V3,
} from "./solid";

export type OwlPose = Held & {
  /** Feathers: 1 is fluffed right up, -1 is slicked thin. */
  puff: number;
  /** Each tuft in degrees, out and down is more; and how tall they stand. */
  tuftL: number;
  tuftR: number;
  tall: number;
  /** How the upper lids lean (the outer corner down is more). `low` is the lower lid, up. */
  lean: number;
  low: number;
  eyes: number;
  beak: number;
  blush: number;
};
const REST: OwlPose = {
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
  puff: 0,
  tuftL: 0,
  tuftR: 0,
  tall: 1,
  lean: 0,
  low: 0,
  eyes: 1,
  beak: 0,
  blush: 0,
};

const BROWN: Tones = ["#735539", "#987552", "#bd9870"],
  DEEP: Tones = ["#4c3625", "#6f5238", "#8d6c4c"],
  DISC: Tones = ["#d9c39c", "#efdfc3", "#fff8ea"],
  DISC2: Tones = ["#c9b087", "#e3cfab", "#f8ead0"],
  HORN: Tones = ["#a86c06", "#dd9c18", "#ffd05c"],
  THROAT: Tones = ["#c9ad82", "#e6d2ad", "#fbeed4"];
const INK = "#24180F";
const NONE: Worn = { behind: "", front: "", shade: "" };

const FIT: Fit = {
  hat: { at: [0, -53.5, -4], tip: 15, lean: -5, wide: 1, brim: 37 },
  eyes: {
    x: 17.2,
    y: [-27, -27],
    z: 22.5,
    r: 14.2,
    bend: 0.36,
    arm: [
      [31.4, -3.5, 16.5],
      [36.5, -4.6, 8],
      [41.4, -5.4, -4],
      [43.5, -5, -14],
    ],
    bridge: [
      [4.3, -2.5, 26.4],
      [2, -5.6, 27.6],
    ],
  },
  neck: { wide: 30.5, deep: 22, y: 8.5 },
};

function draw(p: OwlPose, lag: Lag, worn: Solids, id: string): Drawn {
  const turn = turning(p.yaw, p.pitch),
    wide = 1 + p.puff * 0.085,
    P = (x: number, y: number, z: number) => turn([x, y, z]);
  // ---- the points of the head
  const T = P(0, -62 - p.puff * 1.5, -4),
    D = P(0, 10 + p.puff * 2.4, 11),
    C = P(0, -43, 16),
    M = P(0, -9, 20);
  const side = (d: number) => ({
    A: P(d * 38 * wide, -52, -12),
    S: P(d * 42.5 * wide, -25, -12),
    J: P(d * 28 * wide, 3.5 + p.puff * 1.6, -2),
    B: P(d * 17, -46.5, 13),
    E: P(d * 35.5, -29, 5),
    K: P(d * 20, -7.5, 13),
    H: P(d * 30 * wide, -40, -34),
    G: P(d * 24 * wide, -8, -30),
  });
  const L = side(-1),
    R = side(1),
    top = P(0, -58, -28);
  const skull = hull([T, D, top, L.A, L.S, L.J, L.H, L.G, R.A, R.S, R.J, R.H, R.G]);
  // ---- loose feathers round the edge, which stand out as it fluffs up
  let edge = "";
  for (const [d, q] of [
    [-1, L],
    [1, R],
  ] as const) {
    const along = [
      mix3(q.A, q.S, 0.72),
      q.S,
      mix3(q.S, q.J, 0.34),
      mix3(q.S, q.J, 0.68),
      q.J,
      mix3(q.J, D, 0.5),
    ];
    along.forEach((a, i) => {
      const next = along[i + 1];
      if (!next) return;
      const out = clamp(1.3 + p.puff * 5.4, 0.4, 9),
        dx = next[0] - a[0],
        dy = next[1] - a[1],
        l = Math.hypot(dx, dy) || 1;
      const mid = mix3(a, next, 0.66),
        tip: V3 = [
          mid[0] + ((-d * dy * -1) / l) * out * 0.9 + (dx / l) * 1.5,
          mid[1] + ((d * -dx * 1) / l) * out * 0.55 * -1 * -1 + 1.2 + p.puff,
          mid[2],
        ];
      edge += facet([a, next, tip], i % 2 ? DEEP : BROWN);
    });
  }
  // ---- the tufts, which bend at their feet
  let tufts = "";
  for (const [i, d] of ([-1, 1] as const).entries()) {
    const turnBy = clamp((d < 0 ? p.tuftL : p.tuftR) + d * lag.own[i], -34, 80) * d * RAD,
      fx = d * 26,
      fy = -52;
    const bend = (x: number, y: number, z: number) => {
      const dx = d * x - fx,
        dy = y - fy,
        up = clamp(-dy / 27),
        k = turnBy * up * (1.6 - 0.6 * up),
        t = dy * (1 + (p.tall - 1) * up);
      return P(fx + dx * Math.cos(k) - t * Math.sin(k), fy + dx * Math.sin(k) + t * Math.cos(k), z);
    };
    const o = bend(37, -46, -12),
      m = bend(25, -50, -4),
      q = bend(13, -56, -5),
      tip = bend(44.5, -80, -14),
      mid = bend(39, -66, -10),
      notch = bend(29, -69, -8);
    tufts += `<g>${facet([o, mid, tip, m], DEEP)}${facet([m, tip, notch, q], ["#5b4230", "#83644a", "#a98663"])}</g>`;
  }
  // ---- the head
  let head = `<path d="${shape(skull)}" fill="#6b4f36" stroke="#6b4f36" stroke-width=".3" stroke-linejoin="round"/>`;
  for (const q of [L, R])
    head +=
      facet([q.A, q.S, q.E, q.B], BROWN) +
      facet([T, q.A, q.B, C], BROWN) +
      facet([q.S, q.J, q.K, q.E], BROWN) +
      facet([q.J, D, M, q.K], BROWN);
  head += `<path d="${line([L.A, T].map((v) => [v[0] + 0.6, v[1] + 0.7] as V2))}" stroke="#fff" stroke-width=".6" opacity=".25" fill="none"/>`;
  // its throat, pale, in three rows of feather
  const thr = (x: number, y: number, z: number) =>
    P(x * (1 + p.puff * 0.2), y + p.puff * 2 * ((y + 6) / 16) + p.beak * 0.5, z + p.puff * 2);
  head +=
    facet([thr(-13, -4, 15), thr(0, -8, 20), thr(0, 9.4, 12.5), thr(-8, 5.6, 11)], THROAT) +
    facet([thr(13, -4, 15), thr(0, -8, 20), thr(0, 9.4, 12.5), thr(8, 5.6, 11)], THROAT);
  for (const [y, w] of [
    [1, 9.5],
    [5, 6],
  ] as const)
    head += `<path d="${line([-1, -0.5, 0, 0.5, 1].map((u, i) => thr(u * w, y + (i % 2 ? 2.1 : 0), 14.6 - Math.abs(u) * 2)))}" fill="none" stroke="#a88658" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>`;

  // ---- the discs: feathers laid out from each eye, leaning back along the side of the face
  const disc = (d: number, r: number, a: number, z = 0): V3 => {
    const u = Math.cos(a) * r,
      v = Math.sin(a) * r;
    return P(
      d * (17.2 + u * 0.95),
      -27 + v * (1 + 0.03 * Math.cos(a)) - (u < 0 && v < 0 ? 1.4 : 0),
      15.5 - u * 0.4 + z
    );
  };
  let discs = "",
    eyes = "";
  const W = 14;
  for (const d of [-1, 1]) {
    discs += `<path d="${shape(Array.from({ length: W * 2 }, (_, i) => disc(d, i % 2 ? 19.6 : 18.7, (i / (W * 2)) * Math.PI * 2)))}" fill="#7a5b3f" stroke="#7a5b3f" stroke-width=".8" stroke-linejoin="round"/>`;
    for (let i = 0; i < W; i++) {
      const a = (i / W) * Math.PI * 2,
        b = ((i + 1) / W) * Math.PI * 2;
      discs += facet(
        [disc(d, 7, a, 2), disc(d, 18.2, a), disc(d, 18.2, b), disc(d, 7, b, 2)],
        i % 2 ? DISC : DISC2
      );
    }
    discs += flat(
      Array.from({ length: W }, (_, i) => disc(d, 10.6, (i / W) * Math.PI * 2, 1.6)),
      d < 0 ? "#fff6e6" : "#f4e6cc"
    );
    // ---- the eye: fixed, so only its lids act
    const [ex, ey] = P(d * 16.8, -27, 18),
      turned = clamp(Math.cos((p.yaw + d * 18) * RAD) / Math.cos(18 * RAD), 0.25, 1.1);
    const rx = 8.3 * p.eyes * turned,
      ry = 9 * p.eyes,
      lid = clamp(d < 0 ? p.lidL : p.lidR),
      eye = `${id}eye${d}`;
    if (p.smile > 0.5) {
      const w = 7.4 * turned;
      eyes += `<path d="M${n(ex - w)} ${n(ey + 2.6)}Q${n(ex)} ${n(ey - 8.6)} ${n(ex + w)} ${n(ey + 2.6)}" fill="none" stroke="${INK}" stroke-width="3.1" stroke-linecap="round"/>`;
    } else {
      const up = ey - ry - 1 + lid * (ry * 2 + 0.4),
        sl = p.lean * d * 1,
        lo = ey + ry + 1 - p.low * ry * 1.5,
        q = rx + 2,
        cut = ey + ry * 0.62;
      const bow = lid > 0.85 ? 4.6 : 1.4 - lid * 1.5,
        upY = Math.min(up, cut);
      eyes += `<clipPath id="${eye}"><ellipse cx="${n(ex)}" cy="${n(ey)}" rx="${n(rx + 0.5)}" ry="${n(ry + 0.5)}"/></clipPath><g clip-path="url(#${eye})"><ellipse cx="${n(ex)}" cy="${n(ey)}" rx="${n(rx)}" ry="${n(ry)}" fill="${INK}"/><ellipse cx="${n(ex)}" cy="${n(ey + ry * 0.66)}" rx="${n(rx * 0.76)}" ry="${n(ry * 0.44)}" fill="#c07a1c" opacity=".85"/><circle cx="${n(ex + 3 * turned * p.eyes)}" cy="${n(ey - 3.8 * p.eyes)}" r="${n(2.9 * p.eyes)}" fill="#fff"/><circle cx="${n(ex - 2.7 * turned * p.eyes)}" cy="${n(ey + 3.6 * p.eyes)}" r="${n((1.35 + 0.7 * p.well) * p.eyes)}" fill="#fff" opacity=".9"/>${full(ex, ey, rx, ry, p.well)}`;
      if (p.low > 0.03)
        eyes += `<path d="M${n(ex - q)} ${n(lo)}Q${n(ex)} ${n(lo - 3)} ${n(ex + q)} ${n(lo)}V${n(ey + ry + 4)}H${n(ex - q)}Z" fill="#f6e8cd"/>`;
      if (lid > 0.02)
        eyes += `<path d="M${n(ex - q)} ${n(upY - sl)}Q${n(ex)} ${n(upY + bow)} ${n(ex + q)} ${n(upY + sl)}V${n(ey - ry - 4)}H${n(ex - q)}Z" fill="${d < 0 ? "#dcc398" : "#cfb387"}"/>`;
      eyes += "</g>";
      if (lid > 0.12) {
        const k = clamp((upY - ey) / ry, -1, 1),
          w = Math.max(lid > 0.85 ? rx * 0.86 : 0, rx * Math.sqrt(1 - k * k)) + 0.5;
        eyes += `<path d="M${n(ex - w)} ${n(upY - (sl * w) / q)}Q${n(ex)} ${n(upY + bow)} ${n(ex + w)} ${n(upY + (sl * w) / q)}" fill="none" stroke="${INK}" stroke-width="${n(1.7 + (lid > 0.85 ? 0.7 : 0))}" stroke-linecap="round"/>`;
      }
    }
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 26.5, -12.5, 9);
      discs += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="${n(5.4 * turned)}" ry="3" fill="#F28B7E" opacity="${n(p.blush * 0.6)}"/>`;
    }
  }
  // ---- the crest between the discs, and the beak: a ridge, two sides, a hook, and a jaw that drops
  const crest =
    facet([P(-8.5, -53, 9), P(0, -39.5, 19), P(0, -59, 3)], DEEP) +
    facet([P(8.5, -53, 9), P(0, -39.5, 19), P(0, -59, 3)], DEEP);
  const o = clamp(p.beak, 0, 1) * 7.5,
    r0 = P(0, -19.5, 21),
    l1 = P(-5.8, -15.5, 17.5),
    r1 = P(5.8, -15.5, 17.5),
    tip = P(0, -2.6, 26),
    hk = P(0, -10, 26);
  let beak = "";
  if (o > 0.3)
    beak +=
      flat(
        [
          P(-4.6, -12, 17),
          P(4.6, -12, 17),
          P(3, -5 + o * 0.7, 19),
          P(0, -2.6 + o, 20),
          P(-3, -5 + o * 0.7, 19),
        ],
        "#54201C"
      ) +
      `<path d="${shape([P(-2, -5 + o * 0.62, 20), P(0, -6.4 + o * 0.8, 20), P(2, -5 + o * 0.62, 20), P(0, -3.4 + o * 0.82, 20)])}" fill="#ef8f83"/>` +
      facet(
        [
          P(-3.9, -7 + o * 0.62, 18),
          P(0, -3.6 + o * 0.86, 21),
          P(3.9, -7 + o * 0.62, 18),
          P(0, -0.6 + o, 21),
        ],
        ["#8f5a05", "#c08310", "#dda02a"]
      );
  beak +=
    facet([r0, l1, tip, hk], HORN) +
    facet([r0, r1, tip, hk], HORN) +
    flat([P(-2.6, -14.6, 21), P(-1.5, -13.4, 22.4), P(-2.7, -13.2, 21)], "#8a5a08") +
    flat([P(2.6, -14.6, 21), P(1.5, -13.4, 22.4), P(2.7, -13.2, 21)], "#7a4e06");
  const under = flat(
    [
      [l1[0] + 0.6, l1[1] + 1.4],
      [r1[0] + 0.6, r1[1] + 1.4],
      [tip[0] + 1.2, tip[1] + 3.2],
    ],
    "#5b3b18",
    'opacity=".28"'
  );

  // ---- what it wears, each on the head's own points; the scarf turns round the neck, less than the head does
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 6),
    on = { turn, neck, yaw: p.yaw, lag, id, fit: FIT };
  const h = worn.head?.(on) ?? NONE,
    g = worn.eyes?.(on) ?? NONE,
    c = worn.neck?.(on) ?? NONE;
  // an owl's head turns round its own middle
  const place = (roll: number, k = 1, middle = -20) =>
    `translate(${n(p.x)} ${n(p.y)}) rotate(${n(roll)} 0 ${middle}) translate(0 8) scale(${n(p.size * (1 + (p.sx - 1) * k))} ${n(p.size * (1 + (p.sy - 1) * k))}) translate(0 -8)`;
  const chin = shape(hull([T, D, L.S, L.J, R.S, R.J]).map(([x, y]) => [x * 1.02, y + 4.6] as V2));
  const inside = (svg: string) => svg && `<g clip-path="url(#${id}skull)">${svg}</g>`;
  return {
    neckAt: place(p.roll * 0.3, 0.3, 4),
    neck: c.behind.replace(
      "<!--chin-->",
      `<g clip-path="url(#${id}wool)"><path d="${chin}" fill="#0d2c55" opacity=".42"/></g>`
    ),
    chin,
    headAt: place(p.roll),
    skull: shape(skull),
    body:
      h.behind +
      edge +
      tufts +
      head +
      discs +
      crest +
      under +
      inside(g.shade) +
      eyes +
      beak +
      inside(h.shade),
    over: "",
    eyes: g.front,
    hat: h.front,
    plane: {
      head: planeOf(turn, 6),
      eyes: planeOf(turn, 22),
      side: planeOf(turn, 2),
      neck: planeOf(neck, 16),
    },
  };
}

export const OWL: Animal<OwlPose> = {
  rest: REST,
  acts: OWL_ACTS,
  loose: [-1, 1].map((d) => ({
    push: (by) => -by.roll * 0.04 - by.yaw * 0.03 + d * by.y * 0.05,
    stiff: 420,
    calm: 21,
  })),
  order: ["eyes", "side", "head"],
  draw,
  // it fills itself with air until every feather stands, leans in, and blows down its beak
  blowing: (b) => ({
    puff: 1.1 * b.inhale - 0.5 * b.breath + 0.35 * b.glad,
    pitch: 5 * b.inhale - 13 * b.breath - 7 * b.worried,
    y: 4 * b.breath,
    beak: 0.55 * b.breath + 0.6 * b.startled + 0.2 * b.glad,
    lidL: Math.max(b.blink, 0.18 * b.breath, 0.3 * b.worried),
    lidR: Math.max(b.blink, 0.18 * b.breath, 0.3 * b.worried),
    lean: 2 * b.worried + b.breath,
    tuftL: 16 * b.worried + 9 * b.breath - 12 * b.startled,
    tuftR: 16 * b.worried + 9 * b.breath - 12 * b.startled,
    tall: 1 + 0.2 * b.startled,
    eyes: 1 + 0.12 * b.startled + 0.06 * b.worried,
    smile: b.glad > 0.5 ? 1 : 0,
    blush: b.glad,
  }),
};
