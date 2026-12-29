/* A crane's wing: arm, forearm and hand, and every feather that stands on them, each on its own.
   Lengths are life size in meters, in the bird's own frame: x to its left, y up, z to the front. Plain numbers, so it can be drawn without a browser. */
import { clamp, ease, mix, smooth } from "./kit";

export const DEG = Math.PI / 180;
const chance = (i) => {
  const x = Math.sin(i * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};
/* a line through [x, y] pairs, bent softly */
const curve = (x, k) => {
  for (let i = 1; i < k.length; i++)
    if (x < k[i][0] || i === k.length - 1) {
      const [a, p] = k[i - 1],
        [b, q] = k[i];
      return mix(p, q, clamp((x - a) / (b - a)));
    }
};

export const HUM = 0.235,
  ULNA = 0.27,
  HAND = 0.165,
  SHOULDER = [0.072, 0.07, 0.115];
/* Which way the feathers point in the wing's own plane, in degrees from straight out: open, and shut. s runs 0 shoulder, 1 elbow, 2 wrist, 3 fingertip. */
const OPEN = [
  [0, -91],
  [0.6, -93],
  [1, -95],
  [1.5, -90],
  [2, -76],
  [2.35, -56],
  [2.7, -33],
  [3, -13],
];
const SHUT = [
  [0, -86],
  [0.6, -83],
  [1, -82],
  [1.5, -87],
  [2, -93],
  [2.5, -97],
  [3, -99],
];

/* what a feather is made of; the page paints by these */
export const WHITE = 0,
  BLACK = 1;

/** The feathers of one wing: where each stands, how long, how wide. `few` leaves out what a phone cannot show. */
export function plumage(few = false) {
  const F = [];
  const add = (o) => {
    o.r = chance(F.length + 1);
    F.push(o);
  };
  /* ten primaries: the outer ones narrow toward the tip, so the wing ends in fingers */
  const LP = [0.292, 0.303, 0.318, 0.338, 0.362, 0.388, 0.41, 0.42, 0.408, 0.366];
  for (let i = 0; i < 10; i++)
    add({
      big: 1,
      s: 2.04 + (0.95 * i) / 9,
      v: -0.03,
      up: 0,
      L: LP[i],
      W: mix(0.034, 0.03, i / 9),
      black: 1,
      slot: smooth(i, 3.2, 7),
      lean: mix(0.32, 0.56, i / 9),
      lay: 9 - i,
      bend: mix(0.5, 1, i / 9),
      kind: "p",
    });
  for (let i = 0; i < 18; i++)
    add({
      big: 1,
      s: 1.98 - (0.93 * i) / 17,
      v: -0.03,
      up: 0,
      L: mix(0.272, 0.262, i / 17) + 0.012 * Math.sin(i * 0.5),
      W: 0.034,
      black: 0,
      slot: 0,
      lean: 0.24,
      lay: 10 + i,
      bend: 0.35,
      kind: "s",
    });
  /* the long drooping ones over the elbow: they hide the shut wing and hang over the tail */
  for (let i = 0; i < 8; i++)
    add({
      big: 1,
      s: 1.02 - 0.085 * i,
      v: 0.0,
      up: 0.004,
      L: [0.275, 0.3, 0.325, 0.335, 0.325, 0.29, 0.245, 0.2][i],
      W: 0.041,
      black: 0,
      slot: 0,
      lean: 0.06,
      lay: 28 + i * 1.2,
      bend: 0.1,
      droop: 1,
      kind: "t",
    });
  const row = (n, s0, s1, f) => {
    for (let i = 0; i < n; i++) add({ big: 0, s: s0 + ((s1 - s0) * (i + 0.5)) / n, slot: 0, lean: 0.1, bend: 0.12, ...f(i / (n - 1), i) });
  };
  /* on top: rows that grow shorter toward the front edge */
  row(10, 3.0, 2.03, (t) => ({ v: 0.1, up: 1, L: mix(0.15, 0.125, t), W: 0.02, black: 1, lay: 9 * t, fan: 0.9, kind: "c" }));
  row(20, 2.0, 1.0, (t) => ({ v: 0.1, up: 1, L: 0.132, W: 0.026, black: 0, lay: 10 + 18 * t, fan: 1, kind: "c" }));
  row(9, 1.0, 0.16, (t) => ({ v: 0.12, up: 1, L: mix(0.15, 0.12, t), W: 0.032, black: 0, lay: 28 + 8 * t, fan: 1, kind: "c" }));
  row(9, 3.0, 2.05, (t) => ({ v: 0.55, up: 1, L: mix(0.08, 0.072, t), W: 0.0175, black: 0, lay: 9 * t, fan: 0.8, kind: "c" }));
  row(22, 2.02, 1.0, (t) => ({ v: 0.32, up: 1, L: 0.098, W: 0.023, black: 0, lay: 10 + 18 * t, fan: 1, kind: "c" }));
  row(11, 1.0, 0.12, (t) => ({ v: 0.34, up: 1, L: 0.11, W: 0.028, black: 0, lay: 28 + 8 * t, fan: 1, kind: "c" }));
  for (let k = 0; k < 4; k++)
    row(26 - 2 * k, 2.02, 0.1, (t) => ({
      v: 0.48 + 0.145 * k,
      up: 1,
      L: mix(0.08, 0.056, k / 3) * mix(0.9, 1.15, t),
      W: mix(0.021, 0.016, k / 3),
      black: 0,
      lay: 10 + 24 * t,
      fan: 1,
      odd: (k % 2) * 0.5,
      kind: "c",
    }));
  /* three small feathers on the thumb */
  for (let i = 0; i < 3; i++)
    add({
      big: 0,
      s: 2.1 + 0.05 * i,
      v: 0.95,
      up: 1,
      L: [0.085, 0.105, 0.12][i],
      W: 0.015,
      black: 1,
      slot: 0,
      lean: 0.3,
      lay: 6 - 2 * i,
      bend: 0.2,
      fan: 0.35,
      thumb: 1,
      kind: "c",
    });
  /* round the front edge, from the top to below */
  for (let k = 0; k < (few ? 3 : 5); k++)
    row(few ? 34 : 44, 2.98, 0.05, (t, i) => ({
      v: 1,
      edge: mix(64, -60, k / (few ? 2 : 4)),
      up: 1,
      L: mix(0.042, 0.054, chance(i * 7 + k)),
      W: 0.0165,
      black: 0,
      lay: 0,
      fan: 1,
      odd: (k % 2) * 0.45,
      kind: "m",
    }));
  /* and beneath */
  row(14, 3.0, 1.98, (t) => ({ v: 0.1, up: -1, L: mix(0.112, 0.118, t), W: 0.027, black: 0, lay: 0, fan: 0.9, kind: "u" }));
  row(24, 2.0, 0.3, () => ({ v: 0.12, up: -1, L: 0.135, W: 0.032, black: 0, lay: 0, fan: 1, kind: "u" }));
  row(12, 2.95, 2.0, () => ({ v: 0.55, up: -1, L: 0.074, W: 0.021, black: 0, lay: 0, fan: 0.8, kind: "u" }));
  for (let k = 0; k < (few ? 2 : 3); k++)
    row(22, 2.0, 0.12, () => ({ v: 0.4 + 0.24 * k, up: -1, L: mix(0.095, 0.07, k / 2), W: mix(0.03, 0.024, k / 2), black: 0, lay: 0, fan: 1, kind: "u" }));
  return F;
}

/** A resting pose of the wing. e: how far the arm and the hand are open; el: how high each part points (degrees); tw: front edge up; sw: swept forward;
 *  air: how the air bends the tips up; gap: how far the fingers stand apart; droop: how the long inner ones hang. */
export const FOLDED = { e: [0, 0], el: [-74, -76, -78], tw: [0, 0, 0], sw: 0, air: 0, gap: 0, droop: 1 };
export const blend = (a, b, t) => ({
  e: a.e.map((x, i) => mix(x, b.e[i], t)),
  el: a.el.map((x, i) => mix(x, b.el[i], t)),
  tw: a.tw.map((x, i) => mix(x, b.tw[i], t)),
  sw: mix(a.sw, b.sw, t),
  air: mix(a.air, b.air, t),
  gap: mix(a.gap, b.gap, t),
  droop: mix(a.droop, b.droop, t),
});

/* Every feather becomes 12 numbers: root, length; the way it points, half its width; the way its upper side faces, how it bends. */
export const EACH = 12;
const N_EDGE = 26,
  RING = 10;
export const ARM_POINTS = N_EDGE * RING;

/** Lays the feathers of one wing. side: 1 left, -1 right. Writes into `out` from `at`; the flesh of the arm goes into `arm`. */
export function lay(F, w, side, out, at, arm, armAt = 0) {
  const [e1, e2] = w.e,
    th = w.el.map((x) => x * DEG),
    tw = w.tw.map((x) => x * DEG),
    sw = w.sw;
  const angle = [mix(-106, -17, e1) + sw, mix(56, 23, e1) + sw * 0.8, mix(-108, -9, e2) + sw * 0.8].map((x) => x * DEG);
  const el = (s) =>
    curve(s, [
      [0, th[0]],
      [0.5, th[0]],
      [1.5, th[1]],
      [2.45, th[2]],
      [3, th[2] + (th[2] - th[1]) * 0.22],
    ]);
  const tu = (s) =>
    curve(s, [
      [0, tw[0]],
      [0.5, tw[0]],
      [1.5, tw[1]],
      [2.5, tw[2]],
      [3, tw[2]],
    ]);
  /* the plane of the wing at s: u outward, v forward, n up out of it */
  const plane = (s) => {
    const a = el(s),
      b = tu(s),
      c = Math.cos(a),
      d = Math.sin(a),
      p = Math.cos(b),
      q = Math.sin(b);
    return [c, d, 0, -d * q, c * q, p, -d * p, c * p, -q];
  };
  const go = (o, s, a, L) => {
    const [ux, uy, uz, vx, vy, vz] = plane(s),
      c = Math.cos(a) * L,
      d = Math.sin(a) * L;
    return [o[0] + ux * c + vx * d, o[1] + uy * c + vy * d, o[2] + uz * c + vz * d];
  };
  const S = [SHOULDER[0] - 0.02 * (1 - e1), SHOULDER[1] - 0.012 * (1 - e1), SHOULDER[2] - 0.012 * (1 - e1)],
    E = go(S, 0.5, angle[0], HUM),
    W0 = go(E, 1.5, angle[1], ULNA),
    tuck = -0.014 * (1 - e2),
    N2 = plane(2),
    W = [0, 1, 2].map((i) => W0[i] + N2[6 + i] * tuck),
    H = go(W, 2.5, angle[2], HAND),
    J = [S, E, W, H];
  const bone = (s) => {
    const k = Math.min(2, Math.floor(s)),
      t = s - k;
    return [0, 1, 2].map((i) => mix(J[k][i], J[k + 1][i], t));
  };
  const P0 = plane(0.3),
    P2 = plane(2),
    P25 = plane(2.6);
  const F0 = [0, 1, 2].map((i) => S[i] + P0[3 + i] * 0.022),
    F2 = [0, 1, 2].map((i) => W[i] + P2[3 + i] * mix(0.012, 0.02, e2));
  /* the front edge: a skin drawn from the shoulder to the wrist, then along the hand */
  const lead = (s, b) => {
    if (s < 2) {
      const q = s / 2,
        sag = 0.012 * Math.sin(Math.PI * q);
      return [0, 1, 2].map((i) => mix(F0[i], F2[i], q) - P0[3 + i] * sag);
    }
    const t = s - 2,
      o = mix(mix(0.012, 0.02, e2), 0.007, t);
    return [0, 1, 2].map((i) => b[i] + mix(P2[3 + i], P25[3 + i], Math.min(1, t * 2)) * o);
  };
  const thick = (s) =>
    curve(s, [
      [0, 0.026],
      [0.5, 0.022],
      [1.2, 0.0165],
      [2, 0.0115],
      [3, 0.005],
    ]);
  let k = at;
  for (const f of F) {
    const s = clamp(f.s + (f.odd ? (f.odd * 1.9) / 24 : 0), 0.02, 3),
      p = plane(s),
      b = bone(s),
      l = lead(s, b),
      h = thick(s),
      e = s < 2 ? e1 : mix(e1, e2, clamp((s - 2) * 3));
    /* the way it points */
    const base = curve(s, SHUT),
      open = curve(s, OPEN);
    let a = mix(base, open, s < 1.9 ? ease(e1) * 0.4 + e1 * 0.6 : e2) + sw * 0.8;
    if (s > 2) a += w.gap * (s - 2.4) * 9;
    if (f.fan !== undefined && f.fan < 1 && s > 2) a = mix(angle[2] / DEG, a, f.fan);
    if (f.thumb) a = angle[2] / DEG + 3 + 14 * w.gap - (1 - e2) * 2;
    a = (a + (f.r - 0.5) * (f.big ? 1.6 : 7)) * DEG;
    const c = Math.cos(a),
      d = Math.sin(a);
    let D = [p[0] * c + p[3] * d, p[1] * c + p[4] * d, p[2] * c + p[5] * d],
      n = [p[6], p[7], p[8]];
    /* where it stands: on the bone, or on the skin before it; shut, they lie in a pile, the innermost on top */
    const v = f.v,
      hump = f.up > 0 ? Math.sqrt(clamp(1 - v * 0.72)) * h : f.up < 0 ? -Math.sqrt(clamp(1 - v * 0.75)) * h * 0.72 : f.up;
    const pile =
      f.black > 0.5 ? 0.0006 * f.lay * (1 - e) : (1 - e) * (f.up < 0 ? -0.002 : 0.004 + 0.00095 * f.lay + (f.kind === "c" || f.kind === "m" ? 0.01 : 0));
    let q = [0, 1, 2].map((i) => mix(b[i], l[i], v) + n[i] * (hump + pile));
    if (f.kind === "m") {
      const g = f.edge * DEG,
        cg = Math.cos(g),
        sg = Math.sin(g);
      q = [0, 1, 2].map((i) => l[i] + p[3 + i] * h * 0.55 * cg + n[i] * (h * 0.8 * sg + pile));
      /* it lies on the round edge, and points back over it */
      const m = [0, 1, 2].map((i) => p[3 + i] * cg + n[i] * sg),
        t = [0, 1, 2].map((i) => p[i] * (0.95 * cg * cg + 0.12) * mix(0.5, 1, e) + D[i] * 0.45 - p[3 + i] * Math.abs(sg) * 0.95 + n[i] * cg * sg * 0.8);
      n = unit(m);
      D = unit(sub(t, n, dot(t, n) - 0.04));
    } else if (!f.big) {
      /* coverts lie down on what is under them */
      const dip = (f.up > 0 ? -1 : 1) * (0.055 + 0.1 * v) * (f.kind === "u" ? 1.1 : f.black ? 0.15 : 1);
      D = unit([0, 1, 2].map((i) => D[i] + n[i] * dip));
      n = unit(sub(n, D, dot(n, D)));
      if (f.up < 0) n = n.map((x) => -x);
    }
    /* like tiles: the front edge of each lies over the back edge of the next one out */
    const roll = (f.kind === "m" ? 0 : f.up < 0 ? -5 : f.big ? mix(1.5, 7.5, e) : mix(2, 6, e)) * DEG;
    const x = cross(n, D),
      cr = Math.cos(roll),
      sr = Math.sin(roll); /* x: to the back of the wing */
    n = [0, 1, 2].map((i) => n[i] * cr + x[i] * sr);
    let bend = 0;
    if (f.big) bend = f.bend * w.air * (1 + 0.35 * (f.r - 0.5)) - (f.kind === "p" ? 0.03 : 0.085) * mix(0.5, 1, e);
    else bend = f.up < 0 ? 0.05 : -0.05;
    if (f.droop) {
      const g = w.droop * (1 - e1 * 0.85);
      D = unit([D[0] - p[0] * -0.1 * g, D[1] - 0.16 * g, D[2]]);
      n = unit(sub(n, D, dot(n, D)));
    }
    out[k] = q[0] * side;
    out[k + 1] = q[1];
    out[k + 2] = q[2];
    out[k + 3] = f.L * (f.kind === "m" ? mix(0.75, 1, e) : 1);
    out[k + 4] = D[0] * side;
    out[k + 5] = D[1];
    out[k + 6] = D[2];
    out[k + 7] = f.W;
    out[k + 8] = n[0] * side;
    out[k + 9] = n[1];
    out[k + 10] = n[2];
    out[k + 11] = bend;
    k += EACH;
  }
  if (arm)
    for (let i = 0, a = armAt; i < N_EDGE; i++) {
      const s = (i / (N_EDGE - 1)) * 2.98 + 0.01,
        p = plane(s),
        b = bone(s),
        l = lead(s, b),
        h = thick(s) * 0.78 * (i === N_EDGE - 1 ? 0.2 : 1);
      for (let j = 0; j < RING; j++, a += 3) {
        const g = (j / RING) * 2 * Math.PI,
          t = 0.5 + 0.5 * Math.cos(g),
          y = Math.sin(g) * h * (0.45 + 0.55 * Math.sqrt(t));
        for (let i_ = 0; i_ < 3; i_++) arm[a + i_] = (mix(b[i_], l[i_], t) + p[6 + i_] * y + p[3 + i_] * (t - 0.5) * h * 0.4) * (i_ ? 1 : side);
      }
    }
  return J;
}
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const sub = (a, b, k = 1) => [a[0] - b[0] * k, a[1] - b[1] * k, a[2] - b[2] * k];
/** The triangles of the arm's flesh. */
export function armFaces() {
  const T = [];
  for (let i = 0; i < N_EDGE - 1; i++)
    for (let j = 0; j < RING; j++) {
      const a = i * RING + j,
        b = i * RING + ((j + 1) % RING);
      T.push(a, a + RING, b, b, a + RING, b + RING);
    }
  return T;
}

/** One beat, p from 0 to 1: a wide slow stroke down, then up again with the wrist folded. `big` is how far it reaches, `mid` where its middle lies. */
export const DOWN = 0.6;
export function beat(p, big = 1, mid = 9) {
  const sig = (x) => {
    x -= Math.floor(x);
    return x < DOWN ? Math.cos((Math.PI * x) / DOWN) : -Math.cos((Math.PI * (x - DOWN)) / (1 - DOWN));
  };
  const x = p - Math.floor(p),
    hump = (c, w) => {
      let d = Math.abs(x - c);
      d = Math.min(d, 1 - d);
      return d < w ? Math.cos((d / w) * Math.PI * 0.5) ** 2 : 0;
    };
  const up = hump(0.79, 0.27),
    late = hump(0.83, 0.25),
    down = hump(0.29, 0.36);
  const A = 33 * big;
  return {
    e: [1 - 0.4 * up * big, 1 - 0.62 * late * big],
    el: [mid + A * sig(p) + 9 * up * big, mid - 3 + A * 1.12 * sig(p - 0.045) - 6 * up * big, mid - 7 + A * 1.36 * sig(p - 0.105) - 16 * up * big],
    tw: [3 - 7 * down + 12 * up, 1 - 10 * down + 15 * up, -13 * down + 20 * late],
    sw: (7 * -sig(p - 0.05) + 3) * big,
    air: (0.3 * down - 0.1 * hump(0.76, 0.2)) * big + 0.05,
    gap: 0.35 + 0.65 * down,
    droop: 0,
  };
}
/** Held wide on the wind. */
export const GLIDE = { e: [1, 1], el: [10, 5, 9], tw: [2, 0, -2], sw: 3, air: 0.2, gap: 0.9, droop: 0 };

/* one feather: x across it (-1 its front edge, 1 its back edge), y along it. The same lines stand in the page's shader (plume.js). */
export const outline = (y, slot, big) => {
  const q = clamp((y - (big ? 0.86 : 0.7)) / (big ? 0.14 : 0.3)),
    tip = mix(Math.sqrt(1 - q * q), 1 - q * q, slot),
    root = mix(0.35, 1, smooth(y, 0, big ? 0.22 : 0.3));
  return root * tip * mix(1, mix(1, 0.52, smooth(y, 0.4, 0.62)), slot);
};
export function blade(o, k, x, y, hand, f) {
  const L = o[k + 3],
    W = o[k + 7],
    b = o[k + 11],
    D = [o[k + 4], o[k + 5], o[k + 6]],
    n = [o[k + 8], o[k + 9], o[k + 10]],
    s = cross(n, D).map((q) => q * hand);
  const w = W * outline(y, f.slot, f.big) * (x < 0 ? 1 - f.lean : 1 + f.lean * 0.6),
    a = x * w,
    up = L * b * y * y - 0.16 * W * x * x,
    back = f.big ? 0.045 * L * y * y * f.slot : 0;
  const c = 1 / Math.sqrt(1 + 4 * b * b * y * y * 0.35);
  return [0, 1, 2].map((i) => o[k + i] + D[i] * L * y * c + n[i] * up + s[i] * (a + back));
}
