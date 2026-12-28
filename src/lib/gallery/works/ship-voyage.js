/* Where both ships are, at every moment: their ways between the same three rocks, how they lean, how full their sails stand, and how the first one
   is lost. All of it is reckoned once, before the curtain, so that any second can be shown by itself. */
import { SEA, swell } from "./ship-sea";
import { clamp, ease, smooth } from "./kit";

export const RATE = 60,
  SIZE = 1.0;
export const STRIKE = 8.0,
  SECOND = 17.0,
  ARRIVE = 30.0,
  END = 33.0,
  LOOP = 12.0;
/* the three rocks: where, how wide they break the water, how tall they stand, how they are turned */
export const REEF = [
  [0.46, -4.5, 0.26, 1.45, 0.6],
  [0.06, -1.62, 0.21, 1.3, 2.4],
  [0.675, 0.765, 0.15, 0.92, 4.2],
];
export const line = (t, keys) => {
  for (let i = 1; i < keys.length; i++)
    if (t < keys[i][0]) {
      const [a, p] = keys[i - 1],
        [b, r] = keys[i];
      return t <= a ? p : p + (r - p) * ease((t - a) / (b - a));
    }
  return keys.at(-1)[1];
};

/* through points, each at its own second, without a jerk anywhere */
function way(keys, t) {
  let i = 1;
  while (i < keys.length - 1 && t > keys[i][0]) i++;
  const [a, b] = [keys[i - 1], keys[i]],
    h = b[0] - a[0],
    u = clamp((t - a[0]) / h);
  const slope = (j, k) => {
    const p = keys[Math.max(0, j - 1)],
      q = keys[Math.min(keys.length - 1, j + 1)];
    return keys[j][3] ? keys[j][k + 3] : (q[k] - p[k]) / (q[0] - p[0]);
  };
  return [1, 2].map((k) => {
    const m = slope(i - 1, k) * h,
      n = slope(i, k) * h,
      u2 = u * u,
      u3 = u2 * u;
    return a[k] * (2 * u3 - 3 * u2 + 1) + m * (u3 - 2 * u2 + u) + b[k] * (3 * u2 - 2 * u3) + n * (u3 - u2);
  });
}
const FIRST = [
  [-2.5, 0.25, -9.2],
  [0, 0.0, -6.4],
  [1.8, -0.34, -4.0],
  [3.4, -0.68, -2.0],
  [4.7, -0.74, -0.7],
  [6.3, -0.7, 0.0],
  [STRIKE, -0.095, 0.47, 1, 0.62, 0.235],
];
const LAST = [
  [SECOND - 1, -0.95, -8.6],
  [SECOND + 1.6, -0.66, -6.3],
  [SECOND + 4.3, -0.2, -4.4],
  [SECOND + 6.5, 0.42, -2.95],
  [SECOND + 8.1, 0.7, -1.65],
  [SECOND + 9.6, 0.46, -0.55],
  [SECOND + 11.1, 0.02, 0.24],
  [ARRIVE, -0.26, 0.4, 1, -0.07, 0.125],
];

/** A weight on a spring, pulled by `f(t)`. */
function sprung(n, f, hz, damp) {
  const a = new Float32Array(n),
    w = hz * Math.PI * 2,
    d = 1 / RATE;
  let x = f(0),
    v = 0;
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 4; k++) {
      v += (w * w * (f(i * d) - x) - 2 * damp * w * v) * (d / 4);
      x += v * (d / 4);
    }
    a[i] = x;
  }
  return a;
}
const table = (n, f) => Float32Array.from({ length: n }, (_, i) => f(i / RATE));
export const read = (a, t) => {
  const f = clamp(t * RATE, 0, a.length - 1.001),
    i = Math.floor(f);
  return a[i] + (a[i + 1] - a[i]) * (f - i);
};

function sail(keys, n, until, settle) {
  const p = [table(n, (t) => way(keys, Math.min(t, until))[0]), table(n, (t) => way(keys, Math.min(t, until))[1])];
  const yaw = new Float32Array(n),
    fast = new Float32Array(n);
  let last = null;
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      a = way(keys, Math.min(t, until) - 0.05),
      b = way(keys, Math.min(t, until) + (t < until ? 0.05 : 0)),
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      v = Math.hypot(dx, dz) / 0.1;
    let y = v > 0.02 ? Math.atan2(-dz, dx) : (last ?? 0);
    if (last !== null) {
      while (y - last > Math.PI) y -= 2 * Math.PI;
      while (y - last < -Math.PI) y += 2 * Math.PI;
    }
    yaw[i] = last = y;
    fast[i] = t < until ? v : 0;
  }
  const soft = sprung(n, (t) => read(yaw, t), 0.9, 1.0),
    turn = table(n, (t) => (read(soft, t + 0.1) - read(soft, t - 0.1)) / 0.2);
  return { x: p[0], z: p[1], yaw: settle ? soft : yaw, fast, turn };
}

export function voyage() {
  const n = Math.ceil((END + LOOP + 2) * RATE),
    one = sail(FIRST, n, STRIKE, true),
    two = sail(LAST, n, ARRIVE, true);
  /* the first: struck, held, filling, down by the head */
  const since = (t) => t - STRIKE;
  one.whip = sprung(n, (t) => (since(t) > 0 && since(t) < 0.16 ? 0.5 : 0), 1.15, 0.13);
  one.pitch = sprung(
    n,
    (t) => {
      const s = since(t);
      return s < 0
        ? 0.02
        : s < 0.24
          ? 0.24
          : line(s, [
              [0.24, 0.05],
              [1.2, 0.07],
              [3.2, 0.12],
              [4.5, 0.22],
              [6.0, 0.66],
              [6.9, 0.69],
              [8.3, 0.62],
              [10.4, 0.0],
            ]);
    },
    1.0,
    0.4
  );
  one.roll = sprung(
    n,
    (t) => {
      const s = since(t);
      return s < 0
        ? -0.09 * smooth(t, 3.5, 6) + 0.02 * Math.sin(t * 1.3)
        : line(s, [
            [0, -0.1],
            [0.5, 0.17],
            [1.6, 0.12],
            [3.4, 0.22],
            [5.6, 0.26],
            [7.2, 0.18],
            [9.0, 0.12],
          ]);
    },
    0.8,
    0.45
  );
  one.down = sprung(
    n,
    (t) => {
      const s = since(t);
      return s < 0
        ? 0
        : s < 0.25
          ? 0.03
          : line(s, [
              [0.25, 0.012],
              [1.3, 0.0],
              [3.2, -0.05],
              [4.5, -0.085],
              [6.0, -0.085],
              [6.75, -0.1],
              [7.3, -0.28],
              [8.3, -0.9],
              [10.4, -0.955],
            ]);
    },
    1.6,
    0.6
  );
  one.fill = sprung(
    n,
    (t) => {
      const s = since(t);
      return s < 0
        ? 1
        : s < 0.35
          ? 1.7
          : line(s, [
              [0.35, 0.5],
              [1.4, 0.12],
              [3, 0.0],
            ]);
    },
    1.1,
    0.3
  );
  one.flap = table(n, (t) => {
    const s = since(t);
    return s < 0 ? 0.1 + 0.1 * Math.exp(-(((t - 5.4) / 0.8) ** 2)) : 0.25 + 0.75 * smooth(s, 0.2, 0.9) - 0.45 * smooth(s, 3, 6);
  });
  /* and she slides on a little over the rock, then off it */
  const push = sprung(
    n,
    (t) =>
      since(t) < 0
        ? 0
        : line(since(t), [
            [0, 0.03],
            [0.6, 0.0],
            [2.0, -0.05],
            [4.5, -0.13],
            [6.9, -0.16],
            [8.3, -0.1],
            [10.6, 0.6],
          ]),
    1.8,
    0.55
  );
  one.push = push;
  /* the second: it leans out of every turn, and its sails shake as it goes through the wind */
  two.whip = table(n, () => 0);
  two.roll = sprung(n, (t) => clamp(read(two.turn, t) * 0.17, -0.2, 0.2) + 0.012 * Math.sin((t * Math.PI) / 3), 0.7, 0.4);
  two.pitch = table(n, () => 0);
  two.down = table(n, () => 0);
  two.fill = sprung(
    n,
    (t) =>
      t > ARRIVE - 1.6
        ? line(t, [
            [ARRIVE - 1.6, 0.9],
            [ARRIVE + 1.0, 0.36],
          ])
        : 1 - 0.75 * Math.exp(-(((t - SECOND - 5.3) / 0.42) ** 2)) - 0.7 * Math.exp(-(((t - SECOND - 8.9) / 0.42) ** 2)),
    1.2,
    0.32
  );
  two.flap = table(
    n,
    (t) =>
      0.09 + 0.75 * Math.exp(-(((t - SECOND - 5.3) / 0.5) ** 2)) + 0.7 * Math.exp(-(((t - SECOND - 8.9) / 0.5) ** 2)) + 0.05 * smooth(t, ARRIVE - 1, ARRIVE + 1)
  );
  two.push = table(n, () => 0);
  /* her foremast cracks a moment after the blow, leans, and comes down over her side: a pole that falls about its foot, and jumps once */
  one.broke = new Float32Array(n);
  {
    let a = 0.05,
      w = 0.25;
    const D = 1 / RATE,
      FLAT = 1.86;
    for (let i = 0; i < n; i++) {
      if (i * D > STRIKE + 0.3) {
        w += 5.2 * Math.sin(Math.min(a, 1.9)) * D;
        a += w * D;
        if (a > FLAT) {
          a = FLAT;
          w = w > 0.25 ? -w * 0.17 : 0;
        }
        one.broke[i] = a - 0.05 * Math.max(0, 1 - (i * D - STRIKE - 0.3) * 4);
      }
    }
  }
  two.broke = table(n, () => 0);
  one.at = pose(one);
  two.at = pose(two);
  return [one, two];
}
/** A ship as she lies on the water at `t`: her matrix, column by column. */
const pose = (s) => (t, clock, rough, out) => {
  const yaw = read(s.yaw, t),
    c = Math.cos(yaw),
    q = -Math.sin(yaw),
    k = read(s.push, t),
    x = read(s.x, t) + c * k,
    z = read(s.z, t) + q * k,
    L = 0.42;
  const h = (a, b) => swell(x + c * a - q * b, z + q * a + c * b, clock, rough),
    fore = h(L, 0),
    aft = h(-L, 0),
    port = h(0, -0.14),
    star = h(0, 0.14),
    mid = h(0, 0);
  const pitch = -Math.atan2(fore - aft, 2 * L) * 1.3 + read(s.pitch, t),
    roll = Math.atan2(port - star, 0.28) * 0.5 + read(s.roll, t),
    y = SEA + (fore + aft + port + star + mid) / 5 + read(s.down, t);
  /* bow down by `pitch`, over to starboard by `roll` */
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    cr = Math.cos(roll),
    sr = Math.sin(roll);
  const X = [c * cp, -sp, q * cp],
    Y0 = [c * sp, cp, q * sp],
    Z0 = [-q, 0, c];
  const Y = Y0.map((v, i) => v * cr + Z0[i] * sr),
    Z = Z0.map((v, i) => v * cr - Y0[i] * sr);
  out.fromArray([...X.map((v) => v * SIZE), 0, ...Y.map((v) => v * SIZE), 0, ...Z.map((v) => v * SIZE), 0, x, y, z, 1]);
  return { x, z, c, q, yaw };
};
