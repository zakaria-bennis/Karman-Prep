/* The story of the mother and her chick, as plain numbers: where each is at any moment, and how it holds itself. Seconds are the exhibit's own clock.
   The chick jumps off the nest alone and comes down hard, tries once more, and cannot stay up. Its mother opens her wings beside it, and goes just ahead.
   Behind her it flies. Then she turns back, and it goes on alone, into the painting. */
import { TAU, clamp, ease, mix, smooth } from "./kit";
import { DEG, FOLDED, beat, blend } from "./bird-wing";
import { by, turned } from "./bird-body";

export const END = 23,
  LOOP = 9,
  LOW = 0.58,
  RIM = 1.078,
  SIZE = { mother: 0.68, chick: 0.53 };
/** From where the painting is drawn: what is in it stands where it would be seen from here (form.js, uPainter). */
export const EYE = [1.08, 1.55, 4.9];
const TALL = 0.292; /* how high the middle of a standing bird is, for its size */

/* numbers through keys [t, v]: smooth, and never past them */
const line = (keys) => {
  const n = keys.length,
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) {
    const a = d[i - 1] ?? 0,
      b = d[i] ?? 0;
    m.push(i === 0 || i === n - 1 || a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (keys[i + 1][0] < x) i++;
    const h = keys[i + 1][0] - keys[i][0],
      s = (x - keys[i][0]) / h,
      s2 = s * s,
      s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * keys[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * keys[i + 1][1] + (s3 - s2) * h * m[i + 1];
  };
};
/* a way through places [t, x, y, z] */
const way = (keys) => {
  const n = keys.length,
    m = keys.map((k, i) => {
      const a = keys[Math.max(0, i - 1)],
        b = keys[Math.min(n - 1, i + 1)];
      if (i === 0 || i === n - 1) return [1, 2, 3].map((j) => ((b[j] - a[j]) / (b[0] - a[0])) * 0.8);
      const p = k[0] - a[0],
        q = b[0] - k[0];
      return [1, 2, 3].map((j) => (((k[j] - a[j]) / p) * q + ((b[j] - k[j]) / q) * p) / (p + q));
    });
  return (x) => {
    let i = 0;
    while (i < n - 2 && keys[i + 1][0] < x) i++;
    const h = keys[i + 1][0] - keys[i][0],
      s = clamp((x - keys[i][0]) / h),
      s2 = s * s,
      s3 = s2 * s;
    return [0, 1, 2].map(
      (j) => (2 * s3 - 3 * s2 + 1) * keys[i][j + 1] + (s3 - 2 * s2 + s) * h * m[i][j] + (3 * s2 - 2 * s3) * keys[i + 1][j + 1] + (s3 - s2) * h * m[i + 1][j]
    );
  };
};
/* how many beats have gone by, from how many there are in a second; over the last loop always a whole number of them */
const count = (keys) => {
  const f = line(keys),
    step = 0.01;
  let all = 0;
  for (let x = END; x < END + LOOP; x += step) all += f(x + step / 2) * step;
  const k = all > 0.2 ? Math.max(1, Math.round(all)) / all : 1,
    sum = [0];
  for (let x = 0; x < END + LOOP + 1; x += step) sum.push(sum.at(-1) + f(x + step / 2) * (x > END ? k : 1) * step);
  return (t) => {
    const q = clamp(t / step, 0, sum.length - 2),
      i = Math.floor(q);
    return mix(sum[i], sum[i + 1], q - i);
  };
};
/* a place in the painting: where it is seen on the wall, and how far behind it */
const far = (x, y, d) => {
  const k = (EYE[2] + d) / EYE[2];
  return [EYE[0] + (x - EYE[0]) * k, EYE[1] + (y - EYE[1]) * k, -d];
};
/* the round they fly together, before the painting: from the right, toward the visitor, to the left, along the wall */
const ring = (turn, y, r = 1) => [0.1 + 0.26 * r * Math.cos(turn * TAU), y, 0.76 + 0.2 * r * Math.sin(turn * TAU)];
/* and the one the chick flies alone in the end, for ever */
const alone = (t) => {
  const a = TAU * ((t - END) / LOOP) + 2.6;
  return far(-0.12 + 0.36 * Math.cos(a), 2.34 + 0.09 * Math.sin(a + 0.9), 2.5 - 0.9 * Math.sin(a));
};

class Robin {
  constructor(S, o) {
    Object.assign(this, { S, spots: o.spots, flights: (o.flights ?? []).map(way), gaze: o.gaze ?? [], endless: o.endless });
    for (const [k, rest] of Object.entries({ pitch: 34, look: 0, nod: 0, open: 0, el: 20, tilt: 0, flap: 0, crouch: 0, fan: 0.1, roll: 0, gape: 0, shake: 0 }))
      this[k] = line(o[k] ?? [[0, rest], [1, rest]]); // prettier-ignore
    this.beats = count(o.rate);
    this.yaws = this.course();
  }
  /* which place it stands on, or between which two it is */
  where(t) {
    let i = 0;
    while (i < this.spots.length - 1 && t >= this.spots[i + 1].from) i++;
    return i;
  }
  at(t) {
    const i = this.where(t),
      s = this.spots[i],
      n = this.spots[i + 1],
      S = this.S;
    if (t <= s.to) return [s.x, s.y + TALL * S, s.z];
    if (s.flight !== undefined) {
      const p = this.flights[s.flight](t);
      if (!this.endless || t < END - 2) return p;
      const w = smooth(t, END - 2, END),
        q = alone(t);
      return w >= 1 ? q : p.map((v, j) => mix(v, q[j], w));
    }
    const u = clamp((t - s.to) / (n.from - s.to)),
      top = s.high ?? 0.09;
    return [mix(s.x, n.x, u ** 0.7), mix(s.y, n.y, u) + TALL * S + 4 * top * u * (1 - u), mix(s.z, n.z, u)];
  }
  goes(t) {
    const e = 0.06,
      a = this.at(t - e),
      b = this.at(t + e);
    return a.map((v, i) => (b[i] - v) / (2 * e));
  }
  /* 0 on its feet, 1 on its wings */
  aloft(t) {
    const i = this.where(t),
      s = this.spots[i],
      n = this.spots[i + 1];
    if (t <= s.to || s.flight === undefined) return 0;
    return smooth(t, s.to, s.to + 0.35) * (n ? 1 - smooth(t, n.from - 0.4, n.from) : 1);
  }
  /* which way it looks, followed without a break from beginning to end */
  course() {
    const step = 0.02,
      out = [];
    let last = this.spots[0].yaw;
    for (let t = 0; t < END + LOOP + 0.5; t += step) {
      const i = this.where(t),
        s = this.spots[i],
        n = this.spots[i + 1],
        up_ = this.aloft(t);
      let g = s.yaw;
      if (t > s.to && s.flight === undefined) g = mix(s.yaw, n.yaw, ease((t - s.to) / (n.from - s.to)));
      if (t > s.to && s.flight !== undefined) {
        const v = this.goes(t),
          fly = Math.atan2(v[0], v[2]) / DEG,
          base = n && t > (s.to + n.from) / 2 ? n.yaw : s.yaw,
          d = fly - base;
        g = base + (d - 360 * Math.round(d / 360)) * up_;
      }
      g += 360 * Math.round((last - g) / 360);
      out.push((last += clamp(g - last, -9, 9)));
    }
    /* and soft */
    const soft = out.map((_, i) => {
      let a = 0,
        w = 0;
      for (let k = -6; k <= 6; k++) {
        const q = 7 - Math.abs(k);
        a += q * out[clamp(i + k, 0, out.length - 1)];
        w += q;
      }
      return a / w;
    });
    return (t) => {
      const k = clamp(t / step, 0, soft.length - 1.001),
        i = Math.floor(k);
      return mix(soft[i], soft[i + 1], k - i);
    };
  }
  foot(f, t, at, R, yaw) {
    const S = this.S,
      sx = f ? -1 : 1,
      i = this.where(t),
      s = this.spots[i],
      n = this.spots[i + 1],
      on = (q) => {
        const g = by(turned(q.yaw, 0, 0), [sx * 0.05 * S, 0, 0.052 * S]);
        return { at: [q.x + g[0], q.y, q.z + g[2]], yaw: q.yaw + sx * 9 };
      };
    if (t <= s.to) return { ...on(s), flat: 1, flex: 0, curl: s.perch ? 24 : 0 };
    /* drawn up into the belly */
    const under = by(R, [sx * 0.04, -0.122, -0.03]),
      tuck = [0, 1, 2].map((j) => at[j] + under[j] * S),
      a = on(s),
      b = n && on(n);
    if (s.flight === undefined) {
      const u = clamp((t - s.to) / (n.from - s.to)),
        w = Math.sin(Math.PI * u) ** 0.7,
        p = [0, 1, 2].map((j) => mix(mix(a.at[j], b.at[j], ease(u)), tuck[j] - (j === 1 ? 0.07 * S : 0), w * 0.8));
      return { at: p, yaw: mix(a.yaw, b.yaw, u), flat: 1 - 0.75 * w, flex: 40, curl: 26 * w };
    }
    const k = smooth(t, s.to, s.to + 0.32);
    let p = tuck.map((q, j) => mix(a.at[j], q, k)),
      flat = 1 - smooth(t, s.to, s.to + 0.12),
      curl = 75 * k;
    if (n) {
      const reach = by(turned(yaw, 0, 0), [sx * 0.055, -0.285, 0.12]),
        r = smooth(t, n.from - 0.55, n.from - 0.18),
        h = smooth(t, n.from - 0.16, n.from);
      p = p.map((q, j) => mix(mix(q, at[j] + reach[j] * S, r), b.at[j], h));
      flat = Math.max(flat, h);
      curl *= 1 - r;
    }
    return { at: p, yaw: n && t > n.from - 0.4 ? b.yaw : yaw, flat, flex: 70, curl };
  }
  /* t: the story's second (it goes round in the end); now: the seconds that never stop, for breath and small things */
  pose(t, now, see) {
    const S = this.S,
      p = this.at(t),
      v = this.goes(t),
      air = this.aloft(t),
      yaw = this.yaws(t),
      ph = this.beats(t),
      flap = this.flap(t),
      beats = Math.min(1, flap),
      speed = Math.hypot(v[0], v[2]);
    const i = this.where(t),
      s = this.spots[i],
      n = this.spots[i + 1],
      still = t <= s.to;
    /* knees: down before it jumps, and down again as it lands */
    let dip = this.crouch(t);
    if (n && still) dip += 0.085 * smooth(t, s.to - 0.26, s.to - 0.07) * (1 - smooth(t, s.to - 0.07, s.to + 0.01));
    if (still && s.from > 0) dip += (s.hard ?? 0.07) * Math.exp(-((t - s.from) * 7)) * Math.sin(Math.min(Math.PI / 2, (t - s.from) * 22));
    const heave = Math.sin(TAU * (ph - 0.16)) * beats * 0.045 * S * air,
      breath = 0.0025 * S * Math.sin(now * 5.2 + S * 40) * (1 - air),
      at = [p[0], p[1] + heave + breath - dip * S, p[2]];
    /* it leans into its turn, and points where it climbs */
    const e = 0.14,
      turn = (this.yaws(t + e) - this.yaws(t - e)) / (2 * e),
      bank = clamp(-turn * 0.26 * Math.min(1, speed + 0.2), -38, 38) * air,
      climb = Math.atan2(v[1], Math.max(0.4, speed)) / DEG,
      land = n && s.flight !== undefined ? smooth(t, n.from - 0.75, n.from - 0.2) * smooth(t, s.to, s.to + 0.4) : 0,
      pitch = mix(this.pitch(t) - dip * 60, mix(11 + climb * 0.5, 48, land), air) + 3 * Math.sin(TAU * (ph - 0.05)) * beats * air,
      shiver = this.shake(t) * Math.sin(now * 47),
      roll = bank + this.roll(t) + 9 * shiver;
    /* small birds look about in quick turns, and hold still between them */
    const beat_ = now * 0.8 + S * 9,
      j = Math.floor(beat_),
      odd = (k) => {
        const x = Math.sin(k * 91.7 + S * 50) * 43758.5;
        return x - Math.floor(x) - 0.5;
      },
      about = mix(odd(j - 1), odd(j), smooth(beat_ - j, 0, 0.12)) * (1 - air);
    const head = {
      at: [0, mix(0.232, 0.115, air) - 0.02 * this.crouch(t) * 10, mix(0.128, 0.232, air)],
      yaw: this.look(t) + 26 * about,
      pitch: this.nod(t) + 0.25 * climb * air + 8 * odd(j + 40) * (1 - air),
      roll: roll * 0.2 + 14 * mix(odd(j + 7), odd(j + 8), smooth(beat_ - j, 0, 0.12)) * (1 - air) + 20 * shiver,
      nape: mix(60, 24, air),
      set: mix(50, 34, air),
    };
    for (const [a, b, most] of this.gaze) {
      const w = smooth(t, a, a + 0.25) * (1 - smooth(t, b - 0.25, b)) * most;
      if (w <= 0) continue;
      const q = see,
        dx = q[0] - at[0],
        dy = q[1] - at[1] - 0.2 * S,
        dz = q[2] - at[2];
      let g = Math.atan2(dx, dz) / DEG - yaw;
      g -= 360 * Math.round(g / 360);
      head.yaw = mix(head.yaw, clamp(g, -92, 92), w);
      head.pitch = mix(head.pitch, clamp(Math.atan2(dy, Math.hypot(dx, dz)) / DEG, -48, 55), w);
    }
    const R = turned(yaw, pitch, roll),
      feet = [0, 1].map((f) => this.foot(f, t, at, R, yaw));
    const open = clamp(this.open(t) + 0.12 * this.shake(t)),
      el = this.el(t),
      tilt = this.tilt(t),
      w = clamp(flap * 2.2),
      wings = [1, -1].map((k) => {
        const held = {
            e: [clamp(open * 1.08), clamp(open * 1.02)],
            el: [el, el + 3, el + 2],
            tw: [3 + tilt, 1 + tilt, tilt - 2],
            sw: 2,
            air: 0.12 * air + 0.03,
            gap: 0.3 + 0.4 * open,
            droop: 0,
          },
          rest = { ...FOLDED, el: FOLDED.el.map((x) => x + 1.1 * Math.sin(now * 5.2 + S * 40)) };
        let q = blend(rest, held, ease(open));
        if (w > 0) q = blend(q, beat(ph + k * 0.008, clamp(flap, 0.3, 1.2), 12), w);
        return q;
      });
    return {
      at,
      calm: p[1] + breath - dip * S * 0.85 + heave * 0.3,
      yaw,
      pitch,
      roll,
      head,
      feet,
      wings,
      tail: {
        up:
          mix(-4, 2, air) +
          26 * land * air +
          6 * Math.sin(TAU * (ph - 0.1)) * beats * air +
          9 * odd(j + 20) * smooth(beat_ - j, 0, 0.1) * (1 - smooth(beat_ - j, 0.1, 0.4)) * (1 - air),
        fan: clamp(this.fan(t) + 0.75 * land * air + 0.3 * air * beats),
        roll: bank * 0.35,
      },
      gape: 30 * this.gape(t),
    };
  }
}

/* she goes ahead of it, and a little to the outside; both by the same clock */
const T0 = 11.6,
  LAP = 4.4,
  led = (t, late, r, up) => {
    const u = (t - late - T0) / LAP + 0.08;
    return [t, ...ring(u, 1.6 + 0.058 * (t - T0) + up, r)];
  };
export const FAMILY = {
  mother: new Robin(SIZE.mother, {
    spots: [
      { from: 0, to: 6.9, x: 0.5, y: LOW, z: 0.7, yaw: -58 },
      { from: 7.16, to: 7.5, x: 0.45, y: LOW, z: 0.66, yaw: -30 },
      { from: 7.76, to: 10.5, x: 0.4, y: LOW, z: 0.62, yaw: 26, flight: 0 },
      { from: 19.3, to: 99, x: 0.36, y: LOW, z: 0.72, yaw: -128 },
    ],
    flights: [
      [
        [10.5, 0.4, LOW + TALL * SIZE.mother, 0.62],
        [11.0, 0.34, 1.16, 0.84],
        ...[11.8, 12.6, 13.4, 14.2, 15.0, 15.8, 16.6].map((t) => led(t, 0, 1.06, 0.05 + 0.2 * smooth(t, 11.8, 13.2))),
        [17.3, 0.38, 1.78, 0.62],
        [18.3, 0.34, 1.32, 0.86],
        [19.3, 0.36, LOW + TALL * SIZE.mother, 0.72],
      ],
    ],
    rate: [[0, 3], [10.4, 4.2], [11.8, 3.2], [17, 2.6], [18.3, 4.4], [19.4, 4]], // prettier-ignore
    flap: [[0, 0], [10.36, 0], [10.5, 1.15], [12, 1], [13.6, 0.8], [15.8, 0.9], [16.9, 0.35], [17.8, 0.5], [18.5, 1.1], [19.2, 0.9], [19.42, 0]], // prettier-ignore
    open: [[0, 0], [8.35, 0], [8.95, 1], [9.75, 1], [10.15, 0.55], [10.45, 1], [19.2, 1], [19.62, 0], [20, 0]], // prettier-ignore
    el: [[0, 20], [8.4, 5], [9, 44], [9.5, 22], [10.1, 34], [10.45, 40], [12, 12], [19.2, 24]], // prettier-ignore
    tilt: [[0, 0], [8.5, 0], [9, 46], [9.7, 42], [10.4, 10], [10.7, 0]], // prettier-ignore
    crouch: [[0, 0], [2.2, 0], [2.5, 0.05], [2.8, 0], [8.4, 0], [8.8, 0.03], [10, 0.05], [10.4, 0.02], [10.6, 0]], // prettier-ignore
    pitch: [[0, 34], [2.2, 34], [2.5, 20], [2.8, 34], [8.2, 34], [8.8, 24], [10.4, 26], [19.3, 40], [20.4, 38]], // prettier-ignore
    gape: [[0, 0], [2.3, 0], [2.42, 1], [2.6, 0.2], [2.72, 1], [2.95, 0], [8.7, 0], [8.8, 0.8], [9, 0.1], [9.1, 0.8], [9.3, 0]], // prettier-ignore
    fan: [[0, 0.08], [8.4, 0.08], [9, 0.6], [10.4, 0.5], [19.3, 0.4], [20, 0.08]], // prettier-ignore
    gaze: [[-1, 10.7, 0.95], [12.9, 14.6, 0.75], [16.2, 17.4, 0.5], [19.4, 999, 1]], // prettier-ignore
  }),
  chick: new Robin(SIZE.chick, {
    spots: [
      { from: 0, to: 3.6, x: -0.3, y: RIM, z: 0.66, yaw: 48, perch: 1, high: 0.2 },
      { from: 4.36, to: 5.95, x: 0.08, y: LOW, z: 0.86, yaw: 62, high: 0.2, hard: 0.16 },
      { from: 6.5, to: 10.95, x: 0.11, y: LOW, z: 0.88, yaw: 52, hard: 0.13, flight: 0 },
      { from: 999, to: 9999, x: 0, y: 0, z: 0, yaw: 0 },
    ],
    flights: [
      [
        [10.95, 0.11, LOW + TALL * SIZE.chick, 0.88],
        [11.5, 0.2, 1.02, 0.88],
        [12.1, 0.25, 1.32, 0.92],
        led(12.9, 0.75, 0.9, -0.2),
        [13.7, -0.14, 1.4, 0.86], // it sinks, and she waits
        led(14.5, 0.74, 0.9, -0.22),
        led(15.3, 0.72, 0.92, -0.2),
        led(16.1, 0.68, 0.95, -0.16),
        [16.9, -0.1, 1.8, 0.96],
        [17.8, -0.02, 2.06, 0.96],
        [18.7, -0.22, 2.14, 0.6],
        [19.6, ...far(-0.14, 2.2, 0.5)],
        [20.6, ...far(0.16, 2.22, 1.3)],
        [21.6, ...far(0.16, 2.38, 2.2)],
        [23, ...alone(END)],
        [24, ...alone(END + 1)],
      ],
    ],
    endless: true,
    rate: [[0, 5], [3.4, 6.4], [6.5, 6.4], [8.8, 2.4], [10.8, 6], [13.4, 5.6], [15, 4.6], [18, 3.6], [21, 3], [23, 2.4]], // prettier-ignore
    flap: [[0, 0], [1.1, 0], [1.3, 0.6], [1.9, 0.6], [2.1, 0], [3.4, 0], [3.6, 1.2], [4.3, 1.1], [4.55, 0], [5.85, 0], [6, 1.2], [6.45, 1.1], [6.65, 0], [9.2, 0], [9.5, 0.8], [10.2, 0.8], [10.4, 0.2], [10.9, 1.1], [13, 1], [13.5, 1.2], [15, 0.95], [18, 0.85], [20, 0.9], [21.5, 0.7], [22.4, 0.62], [23, 0.62], [23.6, 0.75], [25, 0.12], [26.4, 0.12], [27.4, 0.8], [29, 0.8], [30, 0.12], [31, 0.12], [32, 0.62]], // prettier-ignore
    open: [[0, 0], [1, 0], [1.3, 0.55], [1.9, 0.55], [2.2, 0], [3.3, 0], [3.55, 1], [4.3, 1], [4.55, 0.25], [5.4, 0], [5.8, 0.2], [5.95, 1], [6.5, 1], [7.1, 0], [8.9, 0], [9.4, 0.95], [10.3, 0.9], [10.6, 0.7], [10.9, 1]], // prettier-ignore
    el: [[0, 20], [4.4, 6], [5.2, -12], [5.9, 30], [6.6, 4], [7.2, -10], [9.4, 26], [10.9, 34], [12, 13]], // prettier-ignore
    tilt: [[0, 0], [1.1, 0], [1.4, 26], [1.9, 26], [2.1, 0], [9.1, 0], [9.5, 42], [10.2, 40], [10.8, 6], [11, 0]], // prettier-ignore
    crouch: [[0, 0.02], [0.9, 0.02], [2.3, 0.045], [3.4, 0.05], [3.6, 0], [4.36, 0.03], [4.6, 0.1], [5.1, 0.085], [5.5, 0], [6.5, 0.03], [6.7, 0.1], [7.6, 0.07], [8.6, 0.01], [10.7, 0.03], [10.95, 0]], // prettier-ignore
    pitch: [[0, 30], [2.2, 24], [3.3, 12], [3.7, 34], [4.4, 16], [4.7, 4], [5.4, 30], [6.2, 40], [6.6, 14], [7.6, 24], [8.6, 36], [10.9, 34]], // prettier-ignore
    roll: [[0, 0], [3.7, 0], [3.9, 14], [4.15, -13], [4.4, 8], [4.8, 0], [6.1, 0], [6.25, -13], [6.5, 7], [6.8, 0], [12.9, 0], [13.3, 17], [13.65, -17], [14, 9], [14.4, 0]], // prettier-ignore
    gape: [[0, 0], [0.5, 0], [0.6, 0.9], [0.9, 0.9], [1, 0], [7, 0], [7.1, 0.9], [7.4, 0.9], [7.5, 0], [7.8, 0.9], [8.05, 0.8], [8.15, 0]], // prettier-ignore
    shake: [[0, 0], [5.1, 0], [5.2, 1], [5.5, 1], [5.7, 0]], // prettier-ignore
    fan: [[0, 0.1], [3.4, 0.2], [3.7, 0.9], [4.6, 0.6], [5.3, 0.1], [6, 0.9], [6.8, 0.4], [7.4, 0.1], [9.4, 0.6], [10.9, 0.7], [13, 0.4]], // prettier-ignore
    gaze: [[1.9, 3.3, 0.9], [5.5, 5.95, 0.9], [6.9, 10.9, 0.95], [11.6, 16.8, 0.35]], // prettier-ignore
  }),
};

/** How both hold themselves, `all` seconds after the exhibit came to life. */
export function moment(all) {
  const t = all <= END ? all : END + ((all - END) % LOOP),
    { mother, chick } = FAMILY,
    seen = (k) => {
      const p = FAMILY[k].at(t);
      return [p[0], p[1] + 0.12, p[2]];
    };
  return { mother: mother.pose(t, all, seen("chick")), chick: chick.pose(t, all, seen("mother")) };
}
