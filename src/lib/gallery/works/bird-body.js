/* One robin, put together from its pose: the bones its skin hangs on, and every feather of it, in the hall's own meters. Plain numbers. */
import { clamp, mix } from "./kit";
import { ARM_POINTS, DEG, EACH, cross, dot, lay, plumage, sub, unit } from "./bird-wing";

export const BONES = 17;
const [HEAD, JAW, TAIL, LEG] = [6, 7, 8, 9];
/* rows of a 3x3, from turns: yaw to its left, pitch up, roll to its left side up */
export const turned = (yaw, pitch, roll) => {
  const a = yaw * DEG,
    b = -pitch * DEG,
    c = roll * DEG,
    cy = Math.cos(a),
    sy = Math.sin(a),
    cp = Math.cos(b),
    sp = Math.sin(b),
    cr = Math.cos(c),
    sr = Math.sin(c);
  return [cy * cr + sy * sp * sr, -cy * sr + sy * sp * cr, sy * cp, cp * sr, cp * cr, -sp, -sy * cr + cy * sp * sr, sy * sr + cy * sp * cr, cy * cp];
};
export const by = (R, p) => [R[0] * p[0] + R[1] * p[1] + R[2] * p[2], R[3] * p[0] + R[4] * p[1] + R[5] * p[2], R[6] * p[0] + R[7] * p[1] + R[8] * p[2]];
const col = (R, i) => [R[i], R[i + 3], R[i + 6]],
  plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const frame = (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
/* x is kept as well as it can be, y exactly */
const upright = (x, y) => {
  const Y = unit(y),
    X = unit(sub(x, Y, dot(x, Y)));
  return frame(X, Y, cross(X, Y));
};

export class Bird {
  /** down: the small feathers (robin.py), f: where its joints are, S: how large it stands in the hall, short: how much of its tail has grown */
  constructor(down, f, S, few, short = 1) {
    Object.assign(this, {
      S,
      NB: [f[0], f[1], f[2]],
      ND: [f[3], f[4], f[5]],
      NECK: f[6],
      SEG: f[7],
      KNEE: [f[8], f[9], f[10]],
      TIB: f[11],
      TAR: f[12],
      NE: [f[13], f[14], f[15]],
    });
    this.wing = plumage(few);
    this.info = [];
    for (const hand of [1, -1]) for (const w of this.wing) this.info.push({ ...w, hand });
    this.tail = [];
    for (let i = 0; i < 12; i++) {
      const x = (i - 5.5) / 5.5;
      this.tail.push({
        x,
        y: 0.005 * (1 - Math.abs(x)),
        z: -0.262,
        L: (0.395 - 0.022 * x * x) * short,
        W: 0.032,
        turn: x * 15,
        dip: 0.0,
        hand: x < 0 ? -1 : 1,
        big: 1,
        lean: 0.35 * Math.abs(x),
        kind: "r",
      });
    }
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) / 4;
        this.tail.push({
          x: x * 1.3,
          y: 0.016 - 0.012 * x * x,
          z: -0.245 + 0.045 * k,
          L: 0.13 - 0.02 * k,
          W: 0.029,
          turn: x * 14,
          dip: -0.05,
          hand: 1,
          big: 0,
          lean: 0,
          kind: "b",
        });
      }
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) / 3;
        this.tail.push({
          x: x * 1.2,
          y: -0.02 + 0.008 * x * x,
          z: -0.235 + 0.05 * k,
          L: 0.15 - 0.03 * k,
          W: 0.032,
          turn: x * 13,
          dip: 0.07,
          under: 1,
          hand: 1,
          big: 0,
          lean: 0,
          kind: "v",
        });
      }
    this.tail.forEach((t, i) => this.info.push({ slot: 0, bend: 0, ...t, r: (i * 0.381) % 1 }));
    this.down = [];
    const n = down.length / 12,
      skip = few ? 3 : 1e9;
    for (let i = 0; i < n; i++) {
      if (i % skip === 2) continue;
      const a = i * 12;
      this.down.push({
        p: [...down.slice(a, a + 3)],
        L: down[a + 3] * (few ? 1.2 : 1),
        d: [...down.slice(a + 4, a + 7)],
        W: down[a + 7] * (few ? 1.2 : 1),
        n: [...down.slice(a + 8, a + 11)],
        bone: down[a + 11],
      });
    }
    this.down.forEach((d, i) => this.info.push({ slot: 0, lean: 0, big: 0, bend: 0, hand: 1, r: (i * 0.6180339) % 1, kind: "d", p: d.p }));
    /* the small ones of the body are not in here: they stand on their bones, and are carried where they are drawn */
    this.feathers = new Float32Array((this.info.length - this.down.length) * EACH);
    this.bones = new Float32Array(BONES * 12);
    this.arms = new Float32Array(ARM_POINTS * 6);
  }
  /* a bone: where it stood when it was made, and where it is now */
  set(i, R, o, from) {
    const { bones: b, S } = this;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) b[i * 12 + r * 4 + c] = R[r * 3 + c] * S;
      b[i * 12 + r * 4 + 3] = o[r] - S * (R[r * 3] * from[0] + R[r * 3 + 1] * from[1] + R[r * 3 + 2] * from[2]);
    }
  }
  on(i, p) {
    const b = this.bones,
      k = i * 12;
    return [0, 4, 8].map((r) => b[k + r] * p[0] + b[k + r + 1] * p[1] + b[k + r + 2] * p[2] + b[k + r + 3]);
  }
  /** P: at, yaw, pitch, roll; calm (the height its head keeps); head {at [side, up, ahead], yaw, pitch, roll, nape, set}; feet [{at, flat, flex, curl}]; wings [left, right]; tail {up, fan}; gape */
  pose(P) {
    const { S, NB, ND, NECK, SEG, NE } = this,
      R = turned(P.yaw, P.pitch, P.roll),
      at = P.at;
    this.set(0, R, at, [0, 0, 0]);
    /* the neck: a line of its own length from the breast to the head */
    const level = turned(P.yaw, 0, P.roll * 0.35),
      H = turned(P.yaw + P.head.yaw, P.head.pitch, P.head.roll ?? 0),
      long = NECK * S;
    const p0 = plus(at, by(R, NB), S),
      want = plus([at[0], P.calm ?? at[1], at[2]], by(level, P.head.at), S),
      far = sub(want, p0),
      l = Math.hypot(...far);
    const p1 = plus(p0, far, Math.min(1, (long * 0.985) / l)),
      g = P.head.nape * DEG,
      s = P.head.set * DEG,
      d0 = by(R, [0, Math.sin(s), Math.cos(s)]),
      d1 = by(H, [0, Math.sin(g), Math.cos(g)]);
    const herm = (m, u) => {
      const a = u * u * u,
        b = u * u,
        c0 = 2 * a - 3 * b + 1,
        c1 = (a - 2 * b + u) * m,
        c2 = 3 * b - 2 * a,
        c3 = (a - b) * m;
      return [0, 1, 2].map((i) => c0 * p0[i] + c1 * d0[i] + c2 * p1[i] + c3 * d1[i]);
    };
    const N = 36,
      line = (m) => {
        const q = [],
          a = [0];
        for (let i = 0; i <= N; i++) {
          q.push(herm(m, i / N));
          if (i) a.push(a[i - 1] + Math.hypot(...sub(q[i], q[i - 1])));
        }
        return [q, a];
      };
    let lo = 0,
      hi = long * 5,
      q,
      a;
    for (let k = 0; k < 14; k++) {
      const m = (lo + hi) / 2;
      [q, a] = line(m);
      if (a[N] < long) lo = m;
      else hi = m;
    }
    const nodes = [];
    for (let i = 0, j = 0; i <= SEG; i++) {
      const t = (a[N] * i) / SEG;
      while (j < N - 1 && a[j + 1] < t) j++;
      nodes.push(lerp(q[j], q[j + 1], clamp((t - a[j]) / Math.max(1e-9, a[j + 1] - a[j]))));
    }
    /* a neck does not kink: it eases into the roundest line that its length allows */
    const seg = long / SEG,
      first = plus(p0, d0, seg),
      last = plus(p1, d1, -seg);
    for (let k = 0; k < 34; k++) {
      nodes[0] = p0;
      nodes[SEG] = p1;
      nodes[1] = lerp(nodes[1], first, 0.35);
      nodes[SEG - 1] = lerp(nodes[SEG - 1], last, 0.22);
      const old = nodes.map((v) => v);
      for (let i = 2; i < SEG - 1; i++)
        nodes[i] = [0, 1, 2].map((j) => old[i][j] + 0.1 * (4 * (old[i - 1][j] + old[i + 1][j]) - old[i - 2][j] - old[i + 2][j] - 6 * old[i][j]));
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < SEG; i++) {
          const v = sub(nodes[i + 1], nodes[i]),
            q = Math.hypot(...v) || 1e-6,
            c = (q - seg) / q,
            wa = i === 0 ? 0 : i === SEG - 1 ? 1 : 0.5,
            wb = 1 - wa;
          nodes[i] = plus(nodes[i], v, c * wa);
          nodes[i + 1] = plus(nodes[i + 1], v, -c * wb);
        }
    }
    const x0 = col(R, 0),
      x1 = col(H, 0),
      made = frame([1, 0, 0], ND, [0, -ND[1], ND[2]]);
    const M = (A, B) => {
      const o = [];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(A[r * 3] * B[c * 3] + A[r * 3 + 1] * B[c * 3 + 1] + A[r * 3 + 2] * B[c * 3 + 2]);
      return o;
    }; /* A times B turned over */
    for (let i = 0; i < SEG; i++)
      this.set(1 + i, M(upright(lerp(x0, x1, (i + 0.5) / SEG), sub(nodes[i + 1], nodes[i])), made), nodes[i], plus(NB, ND, (NECK * i) / SEG));
    this.set(HEAD, H, nodes[SEG], NE);
    const hinge = plus(NE, [0, 0.022, 0.055]);
    this.set(JAW, turned(P.yaw + P.head.yaw, P.head.pitch - (P.gape ?? 0), P.head.roll ?? 0), this.on(HEAD, hinge), hinge);
    const root = [0, 0.034, -0.245],
      T = turned(P.yaw, P.pitch - P.tail.up, P.roll + (P.tail.roll ?? 0));
    this.set(TAIL, T, plus(at, by(R, root), S), root);
    /* the legs: the knee is hidden in the plumage, what bends back is the ankle */
    const ahead = col(turned(P.yaw, 0, 0), 2);
    P.feet.forEach((f, k) => {
      const sx = k ? -1 : 1,
        K0 = [this.KNEE[0] * sx, this.KNEE[1], this.KNEE[2]],
        K = plus(at, by(R, K0), S),
        A = this.TIB * S,
        B = this.TAR * S;
      const d = sub(f.at, K),
        L = Math.hypot(...d),
        m = clamp(L, Math.abs(A - B) + 0.05 * S, (A + B) * 0.998),
        u = unit(d),
        F = plus(K, u, m),
        x = (A * A - B * B + m * m) / (2 * m),
        h = Math.sqrt(Math.max(0, A * A - x * x));
      const back = f.pole ?? [-ahead[0], -0.15, -ahead[2]],
        pole = unit(sub(back, u, dot(back, u))),
        ank = plus(plus(K, u, x), pole, h),
        side = col(R, 0),
        i = LEG + k * 4;
      const tib = upright(side, sub(K, ank)),
        tar = upright(side, sub(ank, F));
      this.set(i, tib, K, K0);
      this.set(i + 1, tar, ank, [K0[0], K0[1] - this.TIB, K0[2]]);
      /* flat on the ground, or hanging from the leg */
      const fx = f.flex * DEG,
        z0 = plus([col(tar, 2)[0] * Math.cos(fx), col(tar, 2)[1] * Math.cos(fx), col(tar, 2)[2] * Math.cos(fx)], col(tar, 1), -Math.sin(fx)),
        flat = turned(f.yaw ?? P.yaw, 0, 0),
        z = unit(lerp(z0, col(flat, 2), f.flat)),
        up = unit(sub(lerp(cross(z0, side), [0, 1, 0], f.flat), z, dot(lerp(cross(z0, side), [0, 1, 0], f.flat), z)));
      const foot = frame(cross(up, z), up, z),
        F0 = [K0[0], K0[1] - this.TIB - this.TAR, K0[2]];
      this.set(i + 2, foot, F, F0);
      const c = f.curl * DEG,
        tz = plus([z[0] * Math.cos(c), z[1] * Math.cos(c), z[2] * Math.cos(c)], up, -Math.sin(c)),
        tu = cross(tz, col(foot, 0)),
        T0 = plus(F0, [0, 0.004, 0.05]);
      this.set(i + 3, frame(col(foot, 0), tu, tz), this.on(i + 2, T0), T0);
      f.now = F;
    });
    /* the feathers */
    const o = this.feathers,
      n = this.wing.length,
      arms = this.arms;
    this.tips = [0, 1].map((k) => {
      const J = lay(this.wing, P.wings[k], k ? -1 : 1, o, k * n * EACH, arms, k * ARM_POINTS * 3);
      return J.map((p) => plus(at, by(R, [p[0] * (k ? -1 : 1), p[1], p[2]]), S));
    });
    let k = 2 * n * EACH;
    const fan = P.tail.fan;
    for (const t of this.tail) {
      const g = t.turn * mix(0.12, 1.7, fan) * DEG,
        D = [Math.sin(g), t.dip * (t.under ? 1 : 1), -Math.cos(g)],
        nn = t.under ? [0.25 * t.x, -1, 0] : [0.3 * t.x, 1, 0],
        q = [t.x * mix(0.022, 0.034, fan), 0.032 + t.y, t.z],
        w = unit(D),
        nu = unit(sub(nn, w, dot(nn, w)));
      o.set([q[0], q[1], q[2], t.L, w[0], w[1], w[2], t.W, nu[0], nu[1], nu[2], t.big ? -0.05 : t.under ? -0.02 : -0.05], k);
      this.carry(k, k + EACH, TAIL);
      k += EACH;
    }
    this.carry(0, 2 * n * EACH, 0);
    const b = this.bones;
    for (let i = 0; i < arms.length; i += 3) {
      const x = arms[i],
        y = arms[i + 1],
        z = arms[i + 2];
      arms[i] = b[0] * x + b[1] * y + b[2] * z + b[3];
      arms[i + 1] = b[4] * x + b[5] * y + b[6] * z + b[7];
      arms[i + 2] = b[8] * x + b[9] * y + b[10] * z + b[11];
    }
    return this;
  }
  /* feathers from the bird's own frame into the hall */
  carry(from, to, bone) {
    const o = this.feathers,
      b = this.bones,
      j = bone * 12,
      { S } = this;
    const a = b[j],
      c = b[j + 1],
      d = b[j + 2],
      e = b[j + 4],
      f = b[j + 5],
      g = b[j + 6],
      h = b[j + 8],
      l = b[j + 9],
      m = b[j + 10];
    /* written out, one number at a time: this runs for every feather of every bird, in every picture */
    for (let k = from; k < to; k += EACH) {
      let x = o[k],
        y = o[k + 1],
        z = o[k + 2];
      o[k] = a * x + c * y + d * z + b[j + 3];
      o[k + 1] = e * x + f * y + g * z + b[j + 7];
      o[k + 2] = h * x + l * y + m * z + b[j + 11];
      for (let q = k + 4; q < k + 9; q += 4) {
        x = o[q];
        y = o[q + 1];
        z = o[q + 2];
        o[q] = (a * x + c * y + d * z) / S;
        o[q + 1] = (e * x + f * y + g * z) / S;
        o[q + 2] = (h * x + l * y + m * z) / S;
      }
      o[k + 3] *= S;
      o[k + 7] *= S;
    }
  }
}
