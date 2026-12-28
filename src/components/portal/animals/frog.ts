// The frog, drawn from a pose. Its own anatomy: a low wide head that is mostly mouth, and eyes that stand up on domes. A frog
// pulls its eyes down into its head and lets them up again, one or both, and its lid closes from below. Its throat fills like a
// balloon, its mouth opens all across, and its tongue is long and fast. A hat sits back between the domes, which look over it.
import { full } from "./eye";
import { FROG_ACTS } from "./frogActs";
import type { Animal, Drawn, Fit, Held, Lag, Solids, Worn } from "./kinds";
import {
  clamp,
  depth,
  facet,
  facing,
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

export type FrogPose = Held & {
  /** Each eye's dome: up out of the head is more, sunk into it less. */
  riseL: number;
  riseR: number;
  /** Where the eyes look, right and up, each from -1 to 1; how far each goes its own way; and how wide the dark of them is. */
  lookX: number;
  lookY: number;
  apart: number;
  wide: number;
  /** The throat, 0 flat to 1 full. */
  throat: number;
  /** The mouth: how far open, and its corners, up is more. */
  mouth: number;
  grin: number;
  /** The tongue, 0 in to 1 right out, and which way it goes. */
  tongue: number;
  aim: number;
  blush: number;
};
const REST: FrogPose = {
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
  riseL: 0,
  riseR: 0,
  lookX: 0,
  lookY: 0,
  apart: 0,
  wide: 1,
  throat: 0,
  mouth: 0,
  grin: 0.5,
  tongue: 0,
  aim: 0,
  blush: 0,
};

const GREEN: Tones = ["#3f8238", "#6cb85a", "#a4e085"],
  DARK: Tones = ["#2f682c", "#4f9845", "#79c265"],
  BELLY: Tones = ["#a9c97f", "#d9eeb8", "#f6ffe2"],
  SAC: Tones = ["#a3bf6f", "#dcec9f", "#fdffdf"],
  GOLD: Tones = ["#a8740c", "#e3a823", "#ffdc6b"],
  EAR: Tones = ["#4b7f3c", "#80b765", "#b2dd8e"];
const INK = "#1f1a10",
  LIP = "#2c5a27",
  IN = "#6d2430";
const NONE: Worn = { behind: "", front: "", shade: "" };
const TAU = Math.PI * 2;

/** Its skin, on one side of its face: what has turned away from us is not drawn. */
const skin = (d: number, pts: V3[]) =>
  d *
    pts.reduce((s, a, i) => {
      const b = pts[(i + 1) % pts.length];
      return s + a[0] * b[1] - b[0] * a[1];
    }, 0) >
  0
    ? facet(pts, GREEN)
    : "";

function draw(p: FrogPose, lag: Lag, worn: Solids, id: string): Drawn {
  const turn = turning(p.yaw, p.pitch, -14),
    P = (x: number, y: number, z: number) => turn([x, y, z]);
  const open = clamp(p.mouth, 0, 1),
    sac = clamp(p.throat, 0, 1.15);
  // ---- the mouth goes all across: `u` runs from one corner, -1, to the other, 1
  const lip = (u: number, low = 0): V3 => {
    const a = Math.abs(u),
      c = a ** 2.2;
    return P(
      Math.sin((u * Math.PI) / 2) * 44,
      -3 - 5.5 * c - p.grin * (11 * a ** 2.6 - 2.6) + low * (1 - a ** 2.6),
      25 * Math.cos((u * Math.PI) / 2) - 3 * a + (low ? -2 : 0)
    );
  };
  const drop = open * 15,
    U = [-1, -0.82, -0.6, -0.36, -0.12, 0.12, 0.36, 0.6, 0.82, 1];
  const upper = U.map((u) => lip(u)),
    lower = U.map((u) => lip(u, drop));
  // ---- the points of the head
  const T = P(0, -41, -4),
    back = P(0, -36, -30),
    N0 = P(0, -25, 24),
    D = P(0, 11.5 + drop * 0.72, 12);
  const side = (d: number) => ({
    A: P(d * 23, -39, 4),
    S: P(d * 42, -31, -11),
    C: P(d * 45.5, -11 - p.grin * 10, -5),
    R: P(d * 9.5, -25.5, 22),
    M: P(d * 33, -21, 12),
    J: P(d * 28, 8 + drop * 0.6, 3),
    K: P(d * 44, Math.max(-7, -5 - p.grin * 9) + drop * 0.2, -8),
    H: P(d * 33, -30, -28),
  });
  const L = side(-1),
    Q = side(1),
    low = [L.K, L.J, D, Q.J, Q.K];
  const skull = hull([T, back, L.A, L.S, L.C, L.H, Q.A, Q.S, Q.C, Q.H, ...low, ...lower]);
  let body = "";
  // ---- the throat, a balloon under the chin with folds round it
  if (sac > 0.02) {
    const [cx, cy] = P(0, 9 + drop * 0.7, 8),
      rx = 19 + 12 * sac,
      ry = 3 + 13 * sac,
      B = 16;
    const ring = (k: number, up = 0) =>
      Array.from({ length: B }, (_, i): V2 => {
        const a = (i / B) * TAU;
        return [
          cx + Math.cos(a) * rx * k - (1 - k) * 5,
          cy + ry * 0.45 + Math.sin(a) * ry * k - up,
        ];
      });
    const r3 = ring(1),
      r2 = ring(0.72, ry * 0.08),
      r1 = ring(0.36, ry * 0.2);
    const tilt = (a: V2[], b: V2[], z0: number, z1: number) =>
      a
        .map((v, i) => {
          const j = (i + 1) % B;
          return facet(
            [
              [v[0], v[1], z0],
              [a[j][0], a[j][1], z0],
              [b[j][0], b[j][1], z1],
              [b[i][0], b[i][1], z1],
            ],
            SAC
          );
        })
        .join("");
    body += tilt(r3, r2, 0, rx * 0.55) + tilt(r2, r1, rx * 0.55, rx * 0.85) + flat(r1, "#fbffd9");
    body += `<path d="${shape(r3)}" fill="none" stroke="#8fae5c" stroke-width=".7" opacity=".6"/>`;
  }
  // ---- behind the mouth, then the jaw that drops, then the face over it
  body += `<path d="${shape(skull)}" fill="#3b7a35" stroke="#3b7a35" stroke-width=".3" stroke-linejoin="round"/>`;
  const jaw = [L.K, L.J, D, Q.J, Q.K];
  body +=
    facet([lower[0], L.K, L.J, lower[2], lower[1]], BELLY) +
    facet([lower[2], L.J, D, lower[4], lower[3]], BELLY) +
    facet([lower[4], D, lower[5]], BELLY) +
    facet([lower[7], Q.J, D, lower[5], lower[6]], BELLY) +
    facet([lower[9], Q.K, Q.J, lower[7], lower[8]], BELLY);
  body += `<g clip-path="url(#${id}skull)">`;
  for (const k of [0.4, 0.72])
    body += `<path d="${line([-0.62, -0.3, 0, 0.3, 0.62].map((u) => mix3(lip(u, drop), [jaw[2][0] + u * 40, jaw[2][1] - Math.abs(u) * 5, 0], k)))}" fill="none" stroke="#98b86c" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/>`;
  body += "</g>";
  let mouth = "";
  if (open > 0.03) {
    mouth += `<clipPath id="${id}in"><path d="${shape([...upper, ...[...lower].reverse()])}"/></clipPath><path d="${shape([...upper, ...[...lower].reverse()])}" fill="${IN}"/>`;
    const [tx, ty] = lip(p.aim * 0.2, drop);
    mouth += `<g clip-path="url(#${id}in)"><ellipse cx="${n(tx)}" cy="${n(ty + 1.5)}" rx="${n(17 * (1 - 0.3 * Math.abs(p.yaw / 40)))}" ry="${n(3 + drop * 0.42)}" fill="#ef8585"/><ellipse cx="${n(tx - 3)}" cy="${n(ty + 1)}" rx="8" ry="${n(1 + drop * 0.16)}" fill="#f9a8a2" opacity=".8"/></g>`;
  }
  for (const [d, q] of [
    [-1, L],
    [1, Q],
  ] as const) {
    const up = d < 0 ? upper.slice(0, 5) : upper.slice(5).reverse();
    body +=
      skin(d, [T, q.A, q.R, N0]) +
      skin(d, [q.A, q.S, q.M]) +
      skin(d, [q.S, q.C, up[0], q.M]) +
      skin(d, [q.A, q.M, q.R]) +
      skin(d, [q.M, up[0], up[1], up[2]]) +
      skin(d, [q.M, up[2], up[3], q.R]) +
      skin(d, [
        q.R,
        up[3],
        up[4],
        [(upper[4][0] + upper[5][0]) / 2, (upper[4][1] + upper[5][1]) / 2, upper[4][2]],
        N0,
      ]);
    // the round ear a frog has behind each eye, and the darker marks down its sides
    const ear = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * TAU,
        r = 5.2;
      return P(
        d * (38.5 + Math.cos(a) * r * 0.62),
        -23.5 + Math.sin(a) * r,
        2.5 - Math.cos(a) * r * 1.05
      );
    });
    if ((ear[0][0] - ear[5][0]) * d > 2)
      body +=
        flat(ear, "#3f7a37") +
        facet(
          ear.map((v) =>
            mix3(
              v,
              ear.reduce(
                (s, e): V3 => [s[0] + e[0] / 10, s[1] + e[1] / 10, s[2] + e[2] / 10],
                [0, 0, 0]
              ),
              0.3
            )
          ),
          EAR
        );
    for (const [x, y, r] of [
      [13, -34.5, 3],
      [6.5, -37.5, 1.8],
      [29, -28, 2],
      [19.5, -29.5, 1.5],
    ] as const)
      body += facet(
        Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * TAU + x;
          return P(
            d * x + Math.cos(a) * r * 1.25,
            y + Math.sin(a) * r * 0.85,
            x < 14 ? 10 + (y + 38) * 2.2 : x > 24 ? 11 : 15
          );
        }),
        DARK
      );
    // nostrils
    const [nx, ny] = P(d * 5, -21.5, 25);
    body += `<ellipse cx="${n(nx)}" cy="${n(ny)}" rx="1.5" ry="1.15" fill="${LIP}" transform="rotate(${d * 24} ${n(nx)} ${n(ny)})"/>`;
    if (p.blush > 0.02) {
      const [bx, by] = P(d * 34, -14, 11);
      body += `<ellipse cx="${n(bx)}" cy="${n(by)}" rx="5.6" ry="3.2" fill="#F28B7E" opacity="${n(p.blush * 0.62)}"/>`;
    }
  }
  body += mouth;
  body += `<path d="${line(upper)}" fill="none" stroke="${LIP}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (open > 0.03)
    body += `<path d="${line(lower)}" fill="none" stroke="#8aa95c" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  // dimples where a smile ends
  if (p.grin > 0.25)
    for (const [i, d] of [
      [0, -1],
      [9, 1],
    ] as const)
      body += `<path d="M${n(upper[i][0] - d * 0.6)} ${n(upper[i][1] - 2.6 * p.grin)}q${n(d * 2)} ${n(2.4 * p.grin)} ${n(-d * 0.4)} ${n(5 * p.grin)}" fill="none" stroke="${LIP}" stroke-width="1.7" stroke-linecap="round"/>`;

  // ---- the eyes on their domes, which look over whatever is on its head
  let over = "";
  const domes: string[] = [],
    tops: [number, number] = [0, 0];
  for (const [i, d] of ([-1, 1] as const).entries()) {
    const rise = d < 0 ? p.riseL : p.riseR,
      lid = clamp(d < 0 ? p.lidL : p.lidR),
      E: V3 = [d * 21.5, -42.5 - rise, 1],
      R = 15.8,
      eye = `${id}eye${d}`;
    tops[i] = E[1] - 1;
    const ball = (a: number, b: number, r: number): V3 =>
      P(
        E[0] + Math.sin(a) * Math.cos(b) * r,
        E[1] - Math.sin(b) * r,
        E[2] + Math.cos(a) * Math.cos(b) * r
      );
    const quads: { z: number; svg: string }[] = [],
      all: V3[] = [];
    for (let k = 0; k < 6; k++)
      for (let j = 0; j < 14; j++) {
        const a0 = (j / 14) * TAU,
          a1 = ((j + 1) / 14) * TAU,
          b0 = -0.75 + k * 0.386,
          b1 = b0 + 0.386,
          q = [ball(a0, b0, R), ball(a1, b0, R), ball(a1, b1, R), ball(a0, b1, R)];
        all.push(...q);
        if (facing(k === 5 ? q.slice(0, 3) : q) > 0) continue;
        quads.push({ z: depth(q), svg: facet(q, GREEN) });
      }
    const rim = hull(all);
    domes.push(shape(rim));
    // the skin of the head draws up round its foot
    const foot = Array.from({ length: 12 }, (_, k) => {
      const a = (k / 12) * TAU,
        j = ((k + 1) / 12) * TAU;
      const at = (c: number, up: number) =>
        P(
          E[0] + Math.sin(c) * (up ? R * 0.985 : Math.sin(c) * d > 0 ? 17 : 20),
          up ? E[1] + 3 : -33 + 2.5 * Math.cos(c) + (Math.sin(c) * d > 0 ? 2 * Math.sin(c) * d : 0),
          E[2] + Math.cos(c) * (up ? R * 0.96 : 17.5)
        );
      return [at(a, 0), at(j, 0), at(j, 1), at(a, 1)];
    })
      .filter((q) => facing(q) < 0)
      .sort((a, b) => depth(a) - depth(b));
    over +=
      foot.map((q) => facet(q, GREEN)).join("") +
      `<g>${quads
        .sort((a, b) => a.z - b.z)
        .map((q) => q.svg)
        .join("")}`;
    // the ball of the eye sits in the dome, facing forward and a little out
    const out = d * 0.2,
      up = 0.06,
      mid = ball(out, up, R - 1.5),
      [ex, ey] = mid,
      turned = clamp(Math.cos((p.yaw * Math.PI) / 180 + out) / Math.cos(out), 0.3, 1.08),
      rb = 11.4;
    const socket = Array.from({ length: 18 }, (_, k): V2 => {
        const a = (k / 18) * TAU;
        return [ex + Math.cos(a) * (rb + 1.5) * turned, ey + Math.sin(a) * (rb + 1.3)];
      }),
      white = Array.from({ length: 18 }, (_, k): V2 => {
        const a = (k / 18) * TAU;
        return [ex + Math.cos(a) * rb * turned, ey + Math.sin(a) * rb];
      });
    over += flat(socket, "#3f7d39");
    if (p.smile > 0.5) {
      const w = 8.2 * turned;
      over +=
        flat(white, i ? "#69b257" : "#7ac768") +
        `<path d="M${n(ex - w)} ${n(ey + 2.8)}Q${n(ex)} ${n(ey - 8.4)} ${n(ex + w)} ${n(ey + 2.8)}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    } else {
      const lx = ex + clamp(p.lookX + d * p.apart, -1, 1) * 3.6 * turned,
        ly = ey - clamp(p.lookY + d * p.apart * 0.5, -1, 1) * 3,
        w = p.wide;
      over +=
        `<clipPath id="${eye}"><path d="${shape(white)}"/></clipPath><g clip-path="url(#${eye})">` +
        flat(white, i ? "#efe9d0" : "#fbf8e8");
      const iris = (r: number) =>
          Array.from({ length: 12 }, (_, k): V3 => {
            const a = (k / 12) * TAU;
            return [lx + Math.cos(a) * r * turned, ly + Math.sin(a) * r, 0];
          }),
        o9 = iris(9.8),
        o4 = iris(4);
      o9.forEach((v, k) => {
        const j = (k + 1) % 12,
          a = ((k + 0.5) / 12) * TAU,
          t = 0.42 + 0.34 * (0.5 - 0.5 * Math.sin(a + 0.5)) + (k % 2 ? 0.07 : 0);
        over += `<path d="${shape([v, o9[j], o4[j], o4[k]])}" fill="${t > 0.62 ? GOLD[2] : t > 0.5 ? "#f0be42" : GOLD[1]}"/>`;
      });
      // the dark of a frog's eye is wider than it is tall
      over +=
        `<ellipse cx="${n(lx)}" cy="${n(ly)}" rx="${n(8.3 * w * turned)}" ry="${n(7.2 * w)}" fill="${INK}"/><circle cx="${n(lx + 2.9 * turned)}" cy="${n(ly - 2.9)}" r="2.9" fill="#fff"/><circle cx="${n(lx - 3 * turned)}" cy="${n(ly + 2.6)}" r="1.25" fill="#fff" opacity=".9"/>` +
        full(lx, ly, 8.3 * w * turned, 7.2 * w, p.well);
      over += `<path d="${shape(white.slice(9, 18))}" fill="#1c3b18" opacity=".12" transform="translate(0 1.6)"/>`;
      // the lid comes up from below; the skin above comes down a little to meet it
      {
        const at = ey + rb + 1 - lid * (rb * 1.62),
          from = ey - rb + 2.6 - 3 * clamp((w - 1) * 9) + lid * rb * 0.4 + 1.6 * p.well,
          q = rb + 2,
          sl = 4.4 * p.well * d;
        over += `<path d="M${n(ex - q)} ${n(from - sl)}Q${n(ex)} ${n(from + 2.4)} ${n(ex + q)} ${n(from + sl)}V${n(ey - rb - 4)}H${n(ex - q)}Z" fill="${i ? "#62aa52" : "#74c062"}"/><path d="M${n(ex - q)} ${n(at)}Q${n(ex)} ${n(at - 1 + lid * 3.6)} ${n(ex + q)} ${n(at)}V${n(ey + rb + 4)}H${n(ex - q)}Z" fill="${i ? "#7fbf6c" : "#93d27e"}"/>`;
      }
      over += "</g>";
      if (lid > 0.12) {
        const at = ey + rb + 1 - lid * (rb * 1.62),
          k = clamp((at - ey) / rb, -1, 1),
          hw = Math.max(lid > 0.85 ? rb * 0.92 : 0, rb * Math.sqrt(1 - k * k)) * turned;
        over += `<path d="M${n(ex - hw)} ${n(at)}Q${n(ex)} ${n(at - 1 + lid * 3.6)} ${n(ex + hw)} ${n(at)}" fill="none" stroke="${INK}" stroke-width="${n(lid > 0.85 ? 2.3 : 1.5)}" stroke-linecap="round"/>`;
      }
    }
    over += "</g>";
  }
  // ---- the tongue goes over everything, quick as it is
  if (p.tongue > 0.03) {
    const a0 = lip(0, drop * 0.55),
      far = p.tongue * 58,
      dir = (p.aim * 62 * Math.PI) / 180,
      tip: V2 = [a0[0] + Math.sin(dir) * far, a0[1] - Math.cos(dir) * far * 0.9],
      bendAt: V2 = [a0[0] + Math.sin(dir) * far * 0.35, a0[1] - Math.cos(dir) * far * 0.2 + 4],
      w = 4.6 - p.tongue * 1.4;
    over += `<path d="M${n(a0[0])} ${n(a0[1])}Q${n(bendAt[0])} ${n(bendAt[1])} ${n(tip[0])} ${n(tip[1])}" fill="none" stroke="#c95a63" stroke-width="${n(w * 2 + 1.2)}" stroke-linecap="round"/><path d="M${n(a0[0])} ${n(a0[1])}Q${n(bendAt[0])} ${n(bendAt[1])} ${n(tip[0])} ${n(tip[1])}" fill="none" stroke="#f08a88" stroke-width="${n(w * 2 - 1)}" stroke-linecap="round"/><circle cx="${n(tip[0])}" cy="${n(tip[1])}" r="${n(w + 2.2)}" fill="#f08a88"/><circle cx="${n(tip[0] - 1.4)}" cy="${n(tip[1] - 1.6)}" r="${n(w * 0.45)}" fill="#ffc3bb"/>`;
  }

  // ---- what it wears
  const fit: Fit = {
    hat: { at: [0, -45, -19], tip: 9, lean: -4, wide: 0.92, brim: 33 },
    eyes: {
      x: 23.4,
      y: [tops[0], tops[1]],
      z: 18.5,
      r: 13.4,
      bend: 0.2,
      arm: [
        [37, -1.5, 14],
        [39.5, 0, 6],
        [41, 5, -4],
        [42, 12, -12],
      ],
      bridge: [
        [10.4, -2, 21],
        [4.4, -5.4, 22],
      ],
    },
    neck: { wide: 29, deep: 21, y: 13 },
  };
  const neck = turning(p.yaw * 0.42, p.pitch * 0.25, 8),
    on = { turn, neck, yaw: p.yaw, lag, id, fit };
  const h = worn.head?.(on) ?? NONE,
    g = worn.eyes?.(on) ?? NONE,
    c = worn.neck?.(on) ?? NONE;
  // a frog has no neck to speak of: it rolls about its chin
  const place = (roll: number, k = 1, middle = -4) =>
    `translate(${n(p.x)} ${n(p.y - 5 * sac)}) rotate(${n(roll)} 0 ${middle}) translate(0 10) scale(${n(p.size * (1 + (p.sx - 1) * k))} ${n(p.size * (1 + (p.sy - 1) * k))}) translate(0 -10)`;
  const chin = shape(hull([...low, ...lower]).map(([x, y]) => [x * 1.01, y + 4.4] as V2));
  const clip = (svg: string, to = "skull") => svg && `<g clip-path="url(#${id}${to})">${svg}</g>`;
  return {
    neckAt: place(p.roll * 0.3, 0.3, 8),
    neck: c.behind.replace(
      "<!--chin-->",
      `<g clip-path="url(#${id}wool)"><path d="${chin}" fill="#0d2c55" opacity=".4"/></g>`
    ),
    chin,
    headAt: place(p.roll),
    skull: `${shape(skull)}${domes.join("")}`,
    body: h.behind + body + clip(h.shade),
    over: over + clip(g.shade),
    eyes: g.front,
    hat: h.front,
    plane: {
      head: planeOf(turn, -8),
      eyes: planeOf(turn, 17),
      side: planeOf(turn, 6),
      neck: planeOf(neck, 16),
    },
  };
}

export const FROG: Animal<FrogPose> = {
  rest: REST,
  acts: FROG_ACTS,
  loose: [],
  order: ["head", "over", "eyes", "side"],
  round: ["Headphones", "Earmuffs", "Sweatband", "Visor", "Laurel wreath"],
  draw,
  // it fills its throat, and its eyes sink with the blow, as a frog's do when it pushes
  blowing: (b) => ({
    throat: 1.05 * b.inhale,
    pitch: 6 * b.inhale - 11 * b.breath - 5 * b.worried,
    y: 3 * b.breath - 2 * b.inhale,
    riseL: -5 * b.breath + 4 * b.startled - 2 * b.worried,
    riseR: -5 * b.breath + 4 * b.startled - 2 * b.worried,
    mouth: 0.22 * b.breath + 0.5 * b.startled + 0.3 * b.glad,
    grin: 0.5 - 0.8 * b.worried - 0.6 * b.breath + 0.6 * b.glad,
    lookY: -0.8 * (1 - b.glad),
    wide: 1 + 0.14 * b.startled,
    lidL: Math.max(b.blink, 0.25 * b.breath),
    lidR: Math.max(b.blink, 0.25 * b.breath),
    smile: b.glad > 0.5 ? 1 : 0,
    blush: b.glad,
  }),
};
