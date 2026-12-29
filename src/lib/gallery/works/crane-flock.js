/* The story of the three cranes, as plain numbers: where each is at any moment, and how it holds itself. No browser in here, so it can be looked at in grey (grey.mjs).
   A is the pupil, B the one alone, C the old one. Seconds are the exhibit's own clock. */
import { TAU, clamp, ease, mix, smooth } from "./kit";
import { DEG, FOLDED, beat, blend } from "./crane-wing";
import { by, turned } from "./crane-bird";

export const END = 34,
  LOOP = 9,
  BED = 0.589,
  POND = 0.615,
  SIZE = { a: 0.6, b: 0.58, c: 0.68 };
/* numbers through keys [t, v]: smooth, and never past them */
const pch = (keys) => {
  const n = keys.length,
    t = keys.map((k) => k[0]),
    v = keys.map((k) => k[1]),
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((v[i + 1] - v[i]) / (t[i + 1] - t[i]));
  for (let i = 0; i < n; i++) {
    const a = d[i - 1] ?? 0,
      b = d[i] ?? 0;
    m.push(i === 0 || i === n - 1 || a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  return (x) => {
    if (x <= t[0]) return v[0];
    if (x >= t[n - 1]) return v[n - 1];
    let i = 0;
    while (t[i + 1] < x) i++;
    const h = t[i + 1] - t[i],
      s = (x - t[i]) / h,
      s2 = s * s,
      s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * v[i] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * v[i + 1] + (s3 - s2) * h * m[i + 1];
  };
};
/* a way through places [t, x, y, z]: free curves */
const way = (keys) => {
  const n = keys.length,
    m = keys.map((k, i) => {
      const a = keys[Math.max(0, i - 1)],
        b = keys[Math.min(n - 1, i + 1)],
        h = b[0] - a[0] || 1;
      if (k[4] === 0) return [0, 0, 0];
      if (i === 0 || i === n - 1) return [1, 2, 3].map((j) => (b[j] - a[j]) / h);
      const p = k[0] - a[0],
        q = b[0] - k[0];
      return [1, 2, 3].map((j) => (((k[j] - a[j]) / p) * q + ((b[j] - k[j]) / q) * p) / (p + q));
    });
  return (x) => {
    if (x <= keys[0][0]) return keys[0].slice(1, 4);
    if (x >= keys[n - 1][0]) return keys[n - 1].slice(1, 4);
    let i = 0;
    while (keys[i + 1][0] < x) i++;
    const h = keys[i + 1][0] - keys[i][0],
      s = (x - keys[i][0]) / h,
      s2 = s * s,
      s3 = s2 * s;
    return [0, 1, 2].map(
      (j) => (2 * s3 - 3 * s2 + 1) * keys[i][j + 1] + (s3 - 2 * s2 + s) * h * m[i][j] + (3 * s2 - 2 * s3) * keys[i + 1][j + 1] + (s3 - s2) * h * m[i + 1][j]
    );
  };
};
/* how many beats have gone by, from how many there are in a second */
const count = (keys) => {
  let f = pch(keys);
  {
    let I = 0;
    for (let x = END; x < END + LOOP; x += 0.01) I += f(x + 0.005) * 0.01;
    const g = f,
      k = I > 0.2 ? Math.max(1, Math.round(I)) / I : 1;
    f = (x) => g(x) * (x > END ? k : 1);
  }
  const a = keys[0][0],
    step = 0.02,
    sum = [0];
  for (let x = a; x < END + LOOP + 1; x += step) sum.push(sum.at(-1) + f(x + step / 2) * step);
  return (t) => {
    const k = clamp((t - a) / step, 0, sum.length - 2),
      i = Math.floor(k);
    return mix(sum[i], sum[i + 1], k - i);
  };
};

/* the last loop, for ever: each has its own round */
const round = (t, c, r, from, dir = 1) => {
  const a = from + (dir * TAU * (t - END)) / LOOP;
  return [c[0] + r[0] * Math.cos(a), c[1] + r[1] * Math.sin(a + 0.8), c[2] + r[2] * Math.sin(a)];
};

class Crane {
  constructor(S, o) {
    Object.assign(this, { S, ...o });
    this.nose = pch(
      o.nose ?? [
        [0, 0.45],
        [1, 0.45],
      ]
    );
    this.stand = BED + 0.6 * S;
    for (const k of ["yaw", "pitch", "roll", "air", "long", "up", "ahead", "look", "nod", "open", "el", "crook", "flap", "mid", "crouch", "fan"])
      this[k] = pch(
        o[k] ?? [
          [0, 0],
          [1, 0],
        ]
      );
    this.beats = count(o.rate);
    this.path = way(o.path);
    this.feet = [0, 1].map((f) => this.fall(f));
  }
  /* on a narrow screen it keeps to the middle when it comes near */
  at(t) {
    const p = this.way(t);
    if (this.narrow) p[0] -= this.narrow * smooth(p[2], 0.9, 1.7);
    return p;
  }
  way(t) {
    if (!this.join) return this.path(t);
    const [a, b, c, r, from, dir] = this.join,
      w = smooth(t, a, b);
    if (w <= 0) return this.path(t);
    const q = round(t, c, r, from, dir),
      p = w < 1 ? this.path(t) : q;
    return p.map((x, i) => mix(x, q[i], w));
  }
  /* the way it goes in the air */
  heads(t) {
    const e = 0.1,
      a = this.at(t - e),
      b = this.at(t + e);
    return [(b[0] - a[0]) / (2 * e), (b[1] - a[1]) / (2 * e), (b[2] - a[2]) / (2 * e)];
  }
  /* which way it goes, followed without a break from beginning to end */
  course() {
    const step = 0.025,
      out = [];
    let last = this.yaw(0);
    for (let t = -0.5; t < END + LOOP + 0.6; t += step) {
      const v = this.heads(t);
      let g = Math.hypot(v[0], v[2]) > 0.04 && this.air(t) > 0 ? Math.atan2(v[0], v[2]) / DEG : this.yaw(t);
      g += 360 * Math.round((last - g) / 360);
      if (this.air(t) > 0) {
        const d = g - last;
        g = last + clamp(d, -14, 14);
      }
      out.push((last = g));
    }
    return (t) => {
      const k = clamp((t + 0.5) / step, 0, out.length - 1.001),
        i = Math.floor(k);
      return mix(out[i], out[i + 1], k - i);
    };
  }
  yawAt(t) {
    this.way_ ??= this.course();
    const w = ease(this.air(t)),
      g = this.way_(t);
    let y = this.yaw(t);
    y += 360 * Math.round((g - y) / 360);
    return mix(y, g, w);
  }
  /* where each foot stands, and when: from [from, until, steps a second, share of the time on the ground] */
  fall(f) {
    const out = [],
      sx = f ? -1 : 1,
      S = this.S,
      put = (t) => {
        const p = this.path(t),
          y = this.yaw(t),
          q = by(turned(y, 0, 0), [sx * 0.05 * S, 0, 0.012 * S]);
        return { x: p[0] + q[0], z: p[2] + q[2], yaw: y };
      };
    let now = { a: -9, ...put(this.steps[0]?.[0] ?? 0) };
    for (const [t0, t1, rate, duty, how] of this.steps) {
      const swing = (1 - duty) / rate,
        stance = duty / rate;
      if (how === "on") now = { a: t0 + f * 0.1, ...put(t0 + stance * 0.6) };
      let lift = t0 + (how === "on" ? stance : 0) + (f * 0.5) / rate;
      for (;;) {
        now.b = lift;
        out.push(now);
        const land = lift + swing;
        if (how === "off" && land + stance > t1) {
          now = null;
          break;
        }
        if (land + stance > t1) {
          now = { a: land, ...put(Math.max(t1, land)) };
          break;
        }
        now = { a: land, ...put(land + stance * 0.5) };
        lift = land + stance;
      }
      if (!now) now = { a: 99, x: 0, z: 0, yaw: 0 };
    }
    now.b = 999;
    if (now.a < 90) out.push(now);
    return out;
  }
  foot(f, t, at, yaw, R) {
    const L = this.feet[f],
      S = this.S,
      sx = f ? -1 : 1;
    let i = 0;
    while (i < L.length - 1 && L[i + 1].a <= t) i++;
    const before = t < L[0].a,
      s = before ? { b: -9, x: at[0], z: at[2] } : L[i],
      n = before ? L[0] : L[i + 1],
      tuck = by(R, [sx * 0.04, -0.088, -0.538 + 0.008 * Math.sin(this.beats(t) * TAU - 1.2)]),
      away = [at[0] + tuck[0] * S, at[1] + tuck[1] * S, at[2] + tuck[2] * S];
    if (t <= s.b) return { at: [s.x, BED, s.z], flat: 1, flex: 0, curl: 0, yaw: s.yaw, down: true };
    const flying = !n || n.a - s.b > 0.9;
    if (flying) {
      /* it trails behind; and reaches forward before it lands */
      const k = smooth(t, s.b, s.b + 0.55),
        hang = [s.x, BED + 0.16 * S * smooth(t, s.b, s.b + 0.3), s.z];
      let p = hang.map((q, j) => mix(q, away[j], k)),
        flex = mix(20, 88, k),
        flat = 0;
      if (n) {
        const r = smooth(t, n.a - 0.95, n.a - 0.25),
          g = by(turned(yaw, 0, 0), [sx * 0.055, -0.54, 0.22]),
          h = smooth(t, n.a - 0.3, n.a);
        p = p.map((q, j) => mix(q, at[j] + g[j] * S, r));
        p = p.map((q, j) => mix(q, [n.x, BED, n.z][j], h));
        flex = mix(flex, 18, r);
        flat = h;
      }
      return { at: p, flat, flex, curl: mix(10, 4, flat) };
    }
    const u = clamp((t - s.b) / (n.a - s.b)),
      e = u * u * (3 - 2 * u),
      quick = 1 / (n.a - s.b),
      high = clamp(0.1 + 0.035 * quick, 0.12, 0.24) * S;
    const lift = Math.sin(Math.PI * Math.pow(u, 0.8));
    return { at: [mix(s.x, n.x, e), BED + high * lift, mix(s.z, n.z, e)], flat: Math.pow(1 - lift, 2), flex: 62, curl: 34 * lift, yaw: mix(s.yaw, n.yaw, e) };
  }
  /* t: the story's second (it goes round in the end); now: the seconds that never stop, for breath and small things */
  pose(t, now = t, see = null) {
    const S = this.S,
      p = this.at(t),
      v = this.heads(t),
      air = this.air(t),
      yaw = this.yawAt(t),
      ph = this.beats(t),
      flap = this.flap(t),
      speed = Math.hypot(v[0], v[2]);
    /* it is carried by its strokes: up while the wings go down */
    const heave = Math.sin(TAU * (ph - 0.16)) * Math.min(1, flap) * 0.05 * S * (0.25 + 0.75 * air);
    let bob = 0;
    if (air < 0.5 && speed > 0.05) {
      const s = this.steps.find((q) => t > q[0] && t < q[1]);
      if (s) bob = Math.min(1, speed * 1.4) * 0.016 * S * Math.cos(2 * TAU * (t - s[0]) * s[2] + 0.6) * smooth(t, s[0], s[0] + 0.3) * smooth(s[1], t, t + 0.3);
    }
    const ground = (1 - ease(air)) * (-this.crouch(t) * S),
      breath = 0.003 * S * Math.sin(now * 1.9 + S * 40) * (1 - air);
    const at = [p[0], p[1] + heave + bob + ground + breath, p[2]],
      calm = p[1] + ground * 0.8 + heave * 0.25;
    /* in the air it leans into its turn, and points where it climbs */
    const e = 0.16,
      turn = (this.yawAt(t + e) - this.yawAt(t - e)) / (2 * e),
      bank = clamp(-turn * 0.3 * Math.min(1, speed + 0.25), -44, 44) * air;
    const climb = Math.atan2(v[1], Math.max(0.3, speed)) / DEG,
      pitch = this.pitch(t) + climb * this.nose(t) * air + 2.2 * Math.sin(TAU * (ph - 0.05)) * Math.min(1, flap) * air,
      roll = bank + this.roll(t);
    const long = this.long(t),
      idle = Math.sin(now * 0.63 + S * 90) * Math.sin(now * 0.29 + S * 50);
    const rise = Math.sin(pitch * 0.72 * DEG) * long * air,
      head = {
        at: [0, mix(this.up(t), 0.085, long) + 0.7 * rise, mix(this.ahead(t), 0.735, Math.pow(long, 0.75))],
        yaw: this.look(t) + 7 * idle * (1 - long),
        pitch: this.nod(t) + pitch * 0.35 * long,
        roll: roll * 0.25 * long,
        nape: mix(62, 6, long),
        set: mix(48, 14, long),
      };
    /* it looks at someone */
    for (const [a, b, who, most = 1] of this.gaze ?? []) {
      const w = smooth(t, a, a + 0.6) * (1 - smooth(t, b - 0.6, b)) * most;
      if (w <= 0 || !see) continue;
      const q = see(who),
        y0 = at[1] + 0.6 * S * (1 - long),
        dx = q[0] - at[0],
        dy = q[1] - y0,
        dz = q[2] - at[2];
      let g = Math.atan2(dx, dz) / DEG - yaw;
      g -= 360 * Math.round(g / 360);
      head.yaw = mix(head.yaw, clamp(g, -105, 105), w);
      head.pitch = mix(head.pitch, clamp(Math.atan2(dy, Math.hypot(dx, dz)) / DEG, -30, 62), w);
    }
    const R = turned(yaw, mix(pitch, pitch * 0.45, air), roll),
      feet = [0, 1].map((f) => this.foot(f, t, at, yaw, R));
    /* the wings: shut, held open, or beating; and the left is not always the right */
    const open = this.open(t),
      el = this.el(t),
      crook = this.crook(t),
      w = Math.min(1, flap * 2.2),
      k = [1, -1].map((s) => {
        const held = {
          e: [clamp(open * 1.05), clamp(open)],
          el: [el - 2, el + 4, el + 10],
          tw: [2, 0, -3],
          sw: 4,
          air: 0.1 + 0.08 * air + 0.012 * Math.sin(now * 5.1 + s),
          gap: 0.5 + 0.4 * open,
          droop: 0,
        };
        const rest = { ...FOLDED, el: FOLDED.el.map((x) => x + 1.2 * Math.sin(now * 1.9 + s)) };
        let q = blend(rest, held, ease(open));
        if (w > 0) q = blend(q, beat(ph + s * 0.012 * crook, clamp(flap, 0.3, 1.25), this.mid(t)), w);
        const c = crook * s;
        q.el = q.el.map((x, i) => x + c * [10, 14, 18][i] * ease(open + w));
        if (c < 0) q.e = q.e.map((x) => x * (1 + 0.16 * c));
        return q;
      });
    const spread = this.fan(t);
    return {
      at,
      calm,
      yaw,
      pitch,
      roll,
      head,
      feet,
      wings: k,
      tail: { up: mix(4, -2, air) + 5 * Math.sin(TAU * (ph - 0.1)) * Math.min(1, flap) * air, fan: spread, roll: bank * 0.35 },
      gape: 0,
    };
  }
}
export const HIGH = Object.fromEntries(Object.entries(SIZE).map(([k, S]) => [k, BED + 0.6 * S]));
/* a place in the painting: where it would be on the wall, and how far behind it (for the eye of a wide screen) */
export const far = (t, x, y, d) => {
  const k = (4.9 + d) / 4.9;
  return [t, 1.08 + (x - 1.08) * k, 1.55 + (y - 1.55) * k, -d];
};
export const E = END + LOOP;

export { Crane };
