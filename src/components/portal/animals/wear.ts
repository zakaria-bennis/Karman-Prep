// Things to wear that are solids made for the head they are on: every point is on or round the head, so it turns, tilts
// and is hidden with it. `behind` is drawn before the head, `front` after it, and `shade` is where it darkens the animal.
import type { Make } from "./kinds";
import {
  RAD,
  depth,
  facet,
  facing,
  flat,
  line,
  n,
  shape,
  tone,
  type Tones,
  type V2,
  type V3,
} from "./solid";

const PURPLE: Tones = ["#4b3690", "#7d62c9", "#b09af0"],
  UNDER: Tones = ["#2f2160", "#44318a", "#5a45a5"],
  BAND: Tones = ["#b87a08", "#eab02f", "#ffdb7a"];
/** A wizard's hat, sat back on the head, so that what grows there stands up through or before its brim. Its tip hangs and swings. */
export const hat: Make = ({ turn, fit: { hat: fit }, lag: { hat: swing } }) => {
  const N = 14,
    tip = fit.tip * RAD,
    side = fit.lean * RAD;
  const [hx, hy, hz] = fit.at,
    k0 = fit.wide;
  const put = ([x0, y0, z0]: V3): V3 => {
    const [x, y, z] = [x0 * k0, y0 * k0, z0 * k0];
    const y1 = y * Math.cos(tip) + z * Math.sin(tip),
      z1 = z * Math.cos(tip) - y * Math.sin(tip);
    return turn([
      hx + x * Math.cos(side) - y1 * Math.sin(side),
      hy + x * Math.sin(side) + y1 * Math.cos(side),
      hz + z1,
    ]);
  };
  const s = swing / 26;
  // rings up the hat: how high, how wide, and how far its middle has leaned
  const RINGS = [
    [0, 21.5, 0],
    [6, 19.6, 0],
    [17, 14.6, 0.6],
    [28, 9.8, 2.6 + s * 4],
    [37, 5.8, 7 + s * 11],
    [42.5, 3, 13.5 + s * 17],
  ] as const;
  const ring = ([h, r, lean]: readonly [number, number, number]) =>
    Array.from({ length: N }, (_, i) => {
      const a = ((i + 0.5) / N) * Math.PI * 2;
      return put([Math.cos(a) * r + lean, -h, Math.sin(a) * r * 0.88]);
    });
  const rings = RINGS.map(ring),
    end = put([19 + s * 22, -41.5 + Math.abs(s) * 3, 0]);
  const cone: { z: number; svg: string }[] = [];
  for (let k = 0; k < rings.length - 1; k++)
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N,
        q = [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]];
      if (facing(q) < 0) continue;
      cone.push({ z: depth(q) + k * 0.01, svg: facet(q, k === 0 ? BAND : PURPLE) });
    }
  for (let i = 0; i < N; i++) {
    const q = [rings[5][i], rings[5][(i + 1) % N], end];
    if (facing(q) >= 0) cone.push({ z: depth(q) + 1, svg: facet(q, PURPLE) });
  }
  cone.sort((a, b) => a.z - b.z);
  // the brim, a little wavy, seen from above in front and from below behind
  const M = 20,
    brim = (r: number, i: number): V3 => {
      const a = (i / M) * Math.PI * 2;
      const w = r > 25 ? Math.sin(a * 3 + 0.6) * 1.5 : 0;
      return put([Math.cos(a) * r, 0.4 - w, Math.sin(a) * r * 0.86]);
    };
  // what is nearer than the hat's middle is drawn over the head, the rest behind it, whichever way the head is turned
  let back = "",
    fore = "";
  const outer: V3[] = [],
    middle = put([0, 0, 0])[2];
  const quads = Array.from({ length: M }, (_, i) => [
      brim(20.5, i),
      brim(20.5, i + 1),
      brim(fit.brim, i + 1),
      brim(fit.brim, i),
    ]),
    near = quads.map((q) => depth(q) > middle);
  const first = near.findIndex((v, i) => v && !near[(i + M - 1) % M]);
  for (let k = 0; k < M; k++) {
    const i = (first + k) % M,
      q = quads[i],
      svg = facet(q, facing(q) < 0 ? PURPLE : UNDER);
    if (near[i]) {
      fore += svg;
      if (!outer.length) outer.push(q[3]);
      outer.push(q[2]);
    } else back += svg;
  }
  // its edge has a thickness, and one gold star is sewn on
  const edge = `<path d="${line(outer)}" fill="none" stroke="#4b3690" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  const at = (x: number, y: number) => {
    const h = 20 - y,
      r = 13.6 - (h - 20) * 0.42;
    const a = Math.asin(Math.max(-0.95, Math.min(0.95, (x - 1) / r)));
    return put([x, -h, Math.cos(a) * r * 0.88 + 0.6]);
  };
  const star = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + 0.15,
      r = i % 2 ? 2.3 : 5.1;
    return at(1.6 + Math.cos(a) * r, Math.sin(a) * r);
  });
  const seen = facing([star[0], star[2], star[6]]) > 0;
  const low = outer.map((p, i) => {
    const k = Math.sin((i / (outer.length - 1)) * Math.PI);
    return [p[0] * (1 - 0.06 * (1 - k)) + 0.8 * k, p[1] + 0.4 + 4.9 * Math.sqrt(k), p[2]] as V3;
  });
  return {
    behind: back,
    front:
      cone.map((c) => c.svg).join("") +
      (seen
        ? flat(star, "#ffd56b") +
          flat([star[0], star[1], star[2], star[3], star[4], star[5]], "#f0b63a")
        : "") +
      fore +
      edge,
    shade: flat(
      [...low, ...outer.map((p) => [p[0], p[1] - 1, p[2]] as V3).reverse()],
      "#2a160a",
      'opacity=".34"'
    ),
  };
};

const FRAME: Tones = ["#1d1310", "#43302a", "#9a7c6c"];
/** Round glasses bent to the face: each lens lies along its own side, the bridge steps over between them, and the arms run back along the head and in under the fur or feathers. */
export const glasses: Make = ({ turn, fit: { eyes: fit }, yaw, id: own }) => {
  const N = 18,
    R = fit.r,
    W = 2.5;
  let front = "",
    shade = "",
    arms = "";
  const lens = (d: number, r: number, i: number, z = 0): V3 => {
    const a = (i / N) * Math.PI * 2,
      u = Math.cos(a) * r;
    return turn([
      d * (fit.x + u * 0.93),
      fit.y[d < 0 ? 0 : 1] + Math.sin(a) * r,
      fit.z - u * fit.bend + z,
    ]);
  };
  for (const d of [-1, 1]) {
    const inner = Array.from({ length: N }, (_, i) => lens(d, R - W / 2, i));
    let rim = "";
    for (let i = 0; i < N; i++) {
      // the rim is a round wire: its light comes from which way this piece of it faces
      const a = ((i + 0.5) / N) * Math.PI * 2,
        out = [Math.cos(a) * d, Math.sin(a)];
      const light = 0.5 + 0.5 * (-0.6 * out[0] - 0.8 * out[1]);
      const fill = tone(FRAME, 0.18 + light * 0.72);
      rim += flat(
        [
          lens(d, R - W / 2, i),
          lens(d, R - W / 2, i + 1),
          lens(d, R + W / 2, i + 1),
          lens(d, R + W / 2, i),
        ],
        fill,
        `stroke="${fill}" stroke-width=".35"`
      );
    }
    // glass: a breath of white, and a slant of light that slides across as the head turns
    const slide = d * 1.5 - yaw * 0.3,
      id = `${own}gl${d}`;
    const bar = (x: number, w: number) =>
      shape(
        [
          [fit.x * d + x + 7, -18],
          [fit.x * d + x + 7 + w, -18],
          [fit.x * d + x - 9 + w, 18],
          [fit.x * d + x - 9, 18],
        ].map((p) => {
          const t = turn([p[0], p[1] + fit.y[d < 0 ? 0 : 1], fit.z - 0.5]);
          return [t[0], t[1], 0] as V3;
        })
      );
    front += `<clipPath id="${id}"><path d="${shape(inner)}"/></clipPath><path d="${shape(inner)}" fill="#fff" opacity=".09"/><g clip-path="url(#${id})"><path d="${bar(slide - 7, 5)}${bar(slide + 0.5, 2)}" fill="#fff" opacity=".3"/></g>${rim}`;
    const under = (r: number) =>
      Array.from({ length: N }, (_, i) => {
        const p = lens(d, r, i, -7);
        return [p[0] + 1, p[1] + 3, 0] as V3;
      });
    shade += `<path fill-rule="evenodd" d="${shape(under(R + 1.6))}${shape(under(R - 1.4))}" fill="#2a160a" opacity=".24"/>`;
    const arm = fit.arm.map(([x, y, z]) => turn([d * x, fit.y[d < 0 ? 0 : 1] + y, z]));
    // the far one is behind the head when it is turned
    const seen = Math.min(...arm.slice(1).map((v) => (v[0] - arm[0][0]) * d)) > 0;
    for (let i = 0; seen && i < arm.length - 1; i++) {
      const a = arm[i],
        b = arm[i + 1],
        w = 1.25,
        q: V3[] = [
          [a[0], a[1] - w, a[2]],
          [b[0], b[1] - w, b[2]],
          [b[0], b[1] + w, b[2]],
          [a[0], a[1] + w, a[2]],
        ];
      const f = tone(FRAME, 0.3 + (d < 0 ? 0.32 : 0.06) - i * 0.05);
      arms += flat(q, f, `stroke="${f}" stroke-width=".4"`);
    }
    if (seen)
      shade += `<path d="${line(arm.map((p) => [p[0], p[1] + 2.8] as V2))}" fill="none" stroke="#2a160a" stroke-width="2.4" opacity=".2"/>`;
  }
  const across = fit.bridge.map(([x, y, z]): V3 => [x, y, z]),
    b = [
      ...across.map(([x, y, z]) => turn([-x, fit.y[0] + y, z])),
      ...across.reverse().map(([x, y, z]) => turn([x, fit.y[1] + y, z])),
    ];
  front += `<path d="${line(b)}" fill="none" stroke="#1d1310" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="${line(b.slice(0, 3).map((p) => [p[0], p[1] - 0.5] as V2))}" fill="none" stroke="#7d6357" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`;
  return { behind: "", front: `<g clip-path="url(#${own}skull)">${arms}</g>${front}`, shade };
};

const BLUE: Tones = ["#23599a", "#4a97e0", "#9fd0fb"],
  PALE: Tones = ["#a9b9c9", "#eaf1f7", "#ffffff"];
/** A scarf wound round under the chin: its far side is behind the head, its near side below the beak, and its ends hang and swing. */
export const scarf: Make = ({ neck: turn, fit: { neck: fit }, lag: { tails: swing }, id }) => {
  const N = 22,
    K = 7,
    parts: { z: number; svg: string }[] = [];
  let all = "";
  const tube = (i: number, k: number): V3 => {
    const a = (i / N) * Math.PI * 2,
      b = (k / K) * Math.PI * 2 + 0.3,
      fold = 1 + 0.07 * Math.sin(i * 2.4);
    const r = 6.1 * fold,
      out = Math.cos(b) * r;
    const z = Math.sin(a) * (fit.deep + out);
    return turn([
      Math.cos(a) * (fit.wide + out),
      fit.y + Math.sin(b) * r * 1.16 + (z + 5) * 0.16,
      z - 6,
    ]);
  };
  for (let i = 0; i < N; i++)
    for (let k = 0; k < K; k++) {
      const q = [tube(i, k), tube(i + 1, k), tube(i + 1, k + 1), tube(i, k + 1)];
      if (facing(q) > 0) continue;
      parts.push({ z: depth(q), svg: facet(q, i % 5 === 2 ? PALE : BLUE) });
      all += shape(q);
    }
  parts.sort((a, b) => a.z - b.z);
  // the ends, each a strip of folded cloth with a fringe, hanging from under the knot
  const strip = (x: number, long: number, lean: number, z: number) => {
    let out = "";
    const row = (k: number) => {
      const u = k / 4,
        sw = (swing * 0.5 + lean) * RAD * (0.4 + u);
      const cx = x + Math.sin(sw) * long * u,
        cy = fit.y + 8.5 + Math.cos(sw) * long * u,
        w = 4 + u * 1.5;
      return [
        turn([cx - w, cy + 0.6, z]),
        turn([cx - 0.6, cy, z + 2.4]),
        turn([cx + w, cy - 0.3, z]),
      ];
    };
    for (let k = 0; k < 4; k++) {
      const a = row(k),
        b = row(k + 1),
        t = k === 2 ? PALE : BLUE;
      out += facet([a[0], a[1], b[1], b[0]], t) + facet([a[1], a[2], b[2], b[1]], t);
    }
    const e = row(4);
    let fringe = "";
    for (let i = 0; i <= 5; i++) {
      const u = i / 5,
        p =
          u < 0.45
            ? [
                e[0][0] + (e[1][0] - e[0][0]) * (u / 0.45),
                e[0][1] + (e[1][1] - e[0][1]) * (u / 0.45),
              ]
            : [
                e[1][0] + (e[2][0] - e[1][0]) * ((u - 0.45) / 0.55),
                e[1][1] + (e[2][1] - e[1][1]) * ((u - 0.45) / 0.55),
              ];
      fringe += `M${n(p[0])} ${n(p[1])}l${n((swing * 0.5 + lean) * -0.03)} 3.4`;
    }
    return `<path d="${fringe}" stroke="#7db9f0" stroke-width="1.35" stroke-linecap="round" fill="none"/>${out}`;
  };
  const c: V3 = [-11, fit.y + 8, fit.deep + 1],
    knot = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + 0.2;
      return turn([c[0] + Math.cos(a) * 6.3, c[1] + Math.sin(a) * 5.8, c[2] - 1]);
    }),
    top = turn([c[0] - 1, c[1] - 0.8, c[2] + 5]);
  const tie = knot.map((p, i) => facet([p, knot[(i + 1) % 7], top], BLUE)).join("");
  const ends = strip(-8.5, 15, 7, fit.deep - 1) + strip(-14, 19, -7, fit.deep + 1);
  const dark = `<path d="${shape(knot.map((p) => [p[0] + 0.8, p[1] + 2.6] as V2))}" fill="#143a6b" opacity=".35"/>`;
  return {
    behind: `<clipPath id="${id}wool"><path d="${all}"/></clipPath>${parts.map((p) => p.svg).join("")}<!--chin-->${ends}${dark}${tie}`,
    front: "",
    shade: "",
  };
};
