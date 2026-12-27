// The cape: cloth pinned along the back of his collar, blown by the wind of his flight, that lies on him and
// cannot pass through him or itself. Also the mask's two ties and the tail, which follow a drawn wave.
import { add, sub, mul, dot, cross, len, norm, mix, orth, toW, toL } from "./vec.mjs";
import { pose, HS } from "./pose.mjs";
const TAU = Math.PI * 2;
// the body again, for the cloth to lie on: the same surface as map.glsl's core
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const ell = (x, y, z, a, b, c) => {
  const p = Math.hypot(x / a, y / b, z / c),
    q = Math.hypot(x / a / a, y / b / b, z / c / c);
  return (p * (p - 1)) / Math.max(q, 1e-5);
};
const cap = (p, a, b, r1, r2) => {
  const d = sub(b, a),
    h = Math.max(0, Math.min(1, dot(sub(p, a), d) / dot(d, d)));
  return len(sub(p, add(a, mul(d, h)))) - (r1 + (r2 - r1) * h);
};
export function core(q, J) {
  const [x, y, z] = q,
    m = Math.abs(x);
  let d = ell(x, y - 0.35, z + 0.002, 0.188, 0.165, 0.14);
  d = smin(d, ell(x, y - 0.19, z - 0.004, 0.15, 0.15, 0.122), 0.1);
  d = smin(d, ell(x, y - 0.04, z + 0.004, 0.168, 0.112, 0.138), 0.1);
  d = smin(d, cap([m, y, z], [0.13, 0.44, -0.01], [0.02, 0.52, -0.01], 0.06, 0.075), 0.07);
  d = smin(d, cap(q, [0, 0.46, 0], [0, 0.62, 0.01], 0.08, 0.08), 0.04);
  d = smin(d, ell(m - 0.075, y, z + 0.055, 0.088, 0.088, 0.084), 0.06);
  for (const i of [0, 3])
    d = smin(
      d,
      Math.min(len(sub(q, J[i])) - 0.088, cap(q, J[i], mix(J[i], J[i + 1], 0.6), 0.076, 0.062)),
      0.055
    );
  return d;
}
function all(q, p) {
  const J = p.J;
  let d = core(q, J);
  d = Math.min(
    d,
    cap(q, J[0], J[1], 0.08, 0.06),
    cap(q, J[1], J[2], 0.065, 0.06),
    cap(q, J[3], J[4], 0.085, 0.07),
    cap(q, J[4], J[5], 0.07, 0.065)
  );
  for (const i of [6, 9])
    d = Math.min(
      d,
      cap(q, J[i], J[i + 1], 0.115, 0.08),
      cap(q, J[i + 1], J[i + 2], 0.085, 0.075),
      cap(q, J[i + 2], J[i === 6 ? 12 : 13], 0.075, 0.075)
    );
  for (let i = 1; i < 20; i += 2) {
    const t = p.tail[i],
      e = p.tail[i + 2] ?? p.tail[21];
    d = Math.min(d, cap(q, t.slice(0, 3), e.slice(0, 3), t[3], e[3]));
  }
  return d;
}
export function simulate({
  N = 80,
  T = 3.2,
  loops = 2,
  NX = 31,
  NY = 39,
  sub: SUB = 7,
  rise = 0.3,
  back = -0.42,
  lift = 1.9,
  spread = 3.2,
  speed = 4.8,
  flap = 1.15,
  bend = 0.24,
  len: LEN = 1.45,
  wide: WIDE = 1.6,
} = {}) {
  const pins = (p) => {
    const out = [];
    for (let i = 0; i < NX; i++) {
      const a = ((i / (NX - 1)) * 2 - 1) * 1.78;
      let q = [0.3 * Math.sin(a), 0, -0.24 * Math.cos(a) - 0.01];
      const zz = q[2];
      const f = Math.min(1, Math.max(0, (zz + 0.06) / 0.12)),
        ff = f * f * (3 - 2 * f);
      q[1] = 0.33 * (1 - ff) + (0.452 - 0.1 * 0.235) * ff + 0.022;
      for (let k = 0; k < 14; k++) {
        const e = 0.002,
          d = core(q, p.J) - 0.014;
        const g = norm([
          core([q[0] + e, q[1], q[2]], p.J) - core([q[0] - e, q[1], q[2]], p.J),
          0,
          core([q[0], q[1], q[2] + e], p.J) - core([q[0], q[1], q[2] - e], p.J),
        ]);
        q = sub(q, mul(g, d * 0.8));
      }
      out.push(p.w(q));
    }
    return out;
  };
  const p0 = pose(0),
    top = pins(p0);
  let tw = 0;
  const xs = [0];
  for (let i = 1; i < NX; i++) {
    tw += len(sub(top[i], top[i - 1]));
    xs.push(tw);
  }
  const rest = [];
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const v = j / (NY - 1),
        c = (xs[i] / tw) * 2 - 1;
      const wd = tw + (WIDE - tw) * Math.pow(v, 0.85);
      rest.push([(c * wd) / 2, v * LEN * (1 - 0.035 * c * c) + 0]);
    }
  const wind0 = norm([-0.93, rise, back]);
  const X = [],
    V = [];
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const v = j / (NY - 1);
      const r = rest[j * NX + i];
      const b = top[i];
      X.push(
        add(
          add(b, mul(wind0, v * LEN * 0.97)),
          add(
            mul(p0.B[0], (r[0] - rest[i][0]) * 0.55),
            mul([0, 1, -0.3], 0.04 * Math.sin(i * 0.7) * v)
          )
        )
      );
      V.push([0, 0, 0]);
    }
  const C = [];
  const con = (a, b, k) =>
    C.push([a, b, Math.hypot(rest[a][0] - rest[b][0], rest[a][1] - rest[b][1]), k]);
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NX; i++) {
      const a = j * NX + i;
      if (i + 1 < NX) con(a, a + 1, 0.95);
      if (j + 1 < NY) con(a, a + NX, 0.95);
      if (i + 1 < NX && j + 1 < NY) {
        con(a, a + NX + 1, 0.45);
        con(a + 1, a + NX, 0.45);
      }
      if (i + 2 < NX) con(a, a + 2, bend);
      if (j + 2 < NY) con(a, a + 2 * NX, bend);
      if (i + 4 < NX) con(a, a + 4, bend * 0.6);
      if (j + 4 < NY) con(a, a + 4 * NX, bend * 0.6);
    }
  const room = new Float64Array(X.length);
  const nC = C.length,
    CA = Int32Array.from(C, (c) => c[0]),
    CB = Int32Array.from(C, (c) => c[1]),
    CL = Float64Array.from(C, (c) => c[2]),
    CS = Float64Array.from(C, (c) => c[3]),
    G = new Float64Array(X.length * 3);
  const frames = [];
  const dt = T / N / SUB;
  for (let f = 0; f < N * loops; f++) {
    for (let ss = 0; ss < SUB; ss++) {
      const t = ((f + ss / SUB) / N) % 1,
        p = pose(t),
        tp = pins(p);
      const pr = X.map((x) => x);
      const Nn = X.map(() => [0, 0, 0]);
      for (let j = 0; j + 1 < NY; j++)
        for (let i = 0; i + 1 < NX; i++) {
          const a = j * NX + i,
            n = cross(sub(X[a + 1], X[a + NX]), sub(X[a + NX + 1], X[a]));
          for (const k of [a, a + 1, a + NX, a + NX + 1]) Nn[k] = add(Nn[k], n);
        }
      const gust = 1 + 0.16 * Math.sin(TAU * (2 * t)) + 0.08 * Math.sin(TAU * (3 * t + 0.3));
      for (let k = NX; k < X.length; k++) {
        const x = X[k];
        const g = (a, b, c, m, o) => Math.sin(a * x[0] + b * x[1] + c * x[2] + TAU * (m * t + o));
        const cc = (xs[k % NX] / tw) * 2 - 1,
          vv = Math.floor(k / NX) / (NY - 1);
        const wv = add(
          add(mul(wind0, speed * gust), mul(p.B[0], cc * spread * (1 - 0.45 * vv) - lift)),
          [
            0.0,
            flap *
              (0.85 * g(4.2, 2.0, 1, 4, 0.1) +
                0.55 * g(6.5, -3, 2, 5, 0.6) +
                0.35 * g(2, 5, 3, 3, 0.8)),
            flap * (0.8 * g(3.8, -1.5, 3, 4, 0.35) + 0.45 * g(7, 2, -2, 7, 0.2)),
          ]
        );
        const n = norm(Nn[k]),
          r = sub(wv, V[k]),
          d = dot(n, r);
        const ac = add(add(mul(n, d * Math.abs(d) * 2.6), mul(r, 1.15)), [0, -1.5, 0]);
        V[k] = add(V[k], mul(ac, dt));
        X[k] = add(X[k], mul(V[k], dt));
      }
      for (let i = 0; i < NX; i++) X[i] = tp[i];
      for (let k = 0; k < X.length; k++) {
        G[3 * k] = X[k][0];
        G[3 * k + 1] = X[k][1];
        G[3 * k + 2] = X[k][2];
      }
      for (let it = 0; it < 10; it++)
        for (let c = 0; c < nC; c++) {
          const a = CA[c],
            b = CB[c],
            wa = a < NX ? 0 : 1,
            wb = b < NX ? 0 : 1;
          if (wa + wb === 0) continue;
          const i = 3 * a,
            j = 3 * b;
          const dx = G[j] - G[i],
            dy = G[j + 1] - G[i + 1],
            dz = G[j + 2] - G[i + 2],
            l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6,
            m = (((l - CL[c]) / l) * CS[c]) / (wa + wb);
          if (wa) {
            G[i] += dx * m;
            G[i + 1] += dy * m;
            G[i + 2] += dz * m;
          }
          if (wb) {
            G[j] -= dx * m;
            G[j + 1] -= dy * m;
            G[j + 2] -= dz * m;
          }
        }
      for (let k = NX; k < X.length; k++) X[k] = [G[3 * k], G[3 * k + 1], G[3 * k + 2]];
      for (let k = NX; k < X.length; k++) {
        const q = p.l(X[k]);
        if (room[k] > 0) {
          room[k] -= len(sub(X[k], pr[k])) + 0.006;
          if (room[k] > 0) continue;
        }
        let d = all(q, p) - 0.034;
        room[k] = d > 0.03 ? d * 0.7 : 0;
        const row = Math.floor(k / NX);
        if (row < 3) d += (0.018 * (3 - row)) / 2;
        if (d < 0) {
          const e = 0.004,
            g = norm([
              all([q[0] + e, q[1], q[2]], p) - all([q[0] - e, q[1], q[2]], p),
              all([q[0], q[1] + e, q[2]], p) - all([q[0], q[1] - e, q[2]], p),
              all([q[0], q[1], q[2] + e], p) - all([q[0], q[1], q[2] - e], p),
            ]);
          X[k] = p.w(sub(q, mul(g, Math.max(d, -0.05))));
        }
      }
      if (ss % 3 === 0) {
        const S = 0.062,
          grid = new Map(),
          cell = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + c + 512;
        for (let k = 0; k < X.length; k++) {
          const c = cell(Math.floor(X[k][0] / S), Math.floor(X[k][1] / S), Math.floor(X[k][2] / S));
          const g = grid.get(c);
          g ? g.push(k) : grid.set(c, [k]);
        }
        for (let k = NX * 3; k < X.length; k++) {
          const x = X[k],
            cx = Math.floor(x[0] / S),
            cy = Math.floor(x[1] / S),
            cz = Math.floor(x[2] / S);
          for (let u = -1; u < 2; u++)
            for (let v = -1; v < 2; v++)
              for (let w = -1; w < 2; w++) {
                const g = grid.get(cell(cx + u, cy + v, cz + w));
                if (!g) continue;
                for (const o of g) {
                  if (
                    o <= k ||
                    Math.abs((o % NX) - (k % NX)) +
                      Math.abs(Math.floor(o / NX) - Math.floor(k / NX)) <
                      4
                  )
                    continue;
                  const d = sub(X[o], X[k]),
                    l = len(d);
                  if (l < S && l > 1e-6) {
                    const m = mul(d, ((S - l) / l) * 0.3);
                    X[k] = sub(X[k], m);
                    X[o] = add(X[o], m);
                  }
                }
              }
        }
      }
      for (let k = NX; k < X.length; k++) V[k] = mul(sub(X[k], pr[k]), 0.996 / dt);
    }
    frames.push(X.map((x) => [...x]));
  }
  // the last lap, its end eased into its own beginning so the loop has no seam
  const A = frames.slice(N * (loops - 1)),
    Pm = frames.slice(N * (loops - 2), N * (loops - 1)),
    M = Math.floor(N * 0.35);
  return {
    NX,
    NY,
    frames: A.map((fr, i) => {
      const w = i < N - M ? 0 : (i - (N - M) + 1) / M,
        e = w * w * (3 - 2 * w);
      return e ? fr.map((x, k) => mix(x, Pm[i][k], e)) : fr;
    }),
  };
}
/** a sheet of cloth as a fine mesh, its normals from the smooth surface */
/** the cloth's own grain, ironed out: what is left are its folds */
export function iron(X, NX, NY, times = 3) {
  let P = X;
  for (let t = 0; t < times; t++)
    P = P.map((x, k) => {
      const i = k % NX,
        j = (k / NX) | 0;
      if (j === 0) return x;
      const h = i > 0 && i < NX - 1 ? mul(add(P[k - 1], P[k + 1]), 0.5) : x,
        v = j < NY - 1 ? mul(add(P[k - NX], P[k + NX]), 0.5) : x;
      return mix(x, mul(add(h, v), 0.5), 0.6);
    });
  return P;
}
export function mesh(X, NX, NY, up = 5) {
  const cr = (a, b, c, d, t) =>
    [0, 1, 2].map((i) => {
      const p = a[i],
        q = b[i],
        r = c[i],
        s = d[i];
      return (
        0.5 *
        (2 * q +
          (r - p) * t +
          (2 * p - 5 * q + 4 * r - s) * t * t +
          (3 * q - p - 3 * r + s) * t * t * t)
      );
    });
  const at = (i, j) => {
    const ci = Math.max(0, Math.min(NX - 1, i)),
      cj = Math.max(0, Math.min(NY - 1, j));
    let v = X[cj * NX + ci];
    if (i < 0) v = sub(mul(X[cj * NX], 2), X[cj * NX + 1]);
    if (i >= NX) v = sub(mul(X[cj * NX + NX - 1], 2), X[cj * NX + NX - 2]);
    if (j >= NY) v = sub(mul(X[(NY - 1) * NX + ci], 2), X[(NY - 2) * NX + ci]);
    if (j < 0) v = sub(mul(X[ci], 2), X[NX + ci]);
    return v;
  };
  const W = (NX - 1) * up + 1,
    Hh = (NY - 1) * up + 1,
    P = [];
  for (let y = 0; y < Hh; y++) {
    const j = Math.min(Math.floor(y / up), NY - 2),
      v = y / up - j;
    for (let x = 0; x < W; x++) {
      const i = Math.min(Math.floor(x / up), NX - 2),
        u = x / up - i;
      P.push(
        cr(
          ...[-1, 0, 1, 2].map((b) =>
            cr(at(i - 1, j + b), at(i, j + b), at(i + 1, j + b), at(i + 2, j + b), u)
          ),
          v
        )
      );
    }
  }
  const v = [],
    id = [];
  for (let y = 0; y < Hh; y++)
    for (let x = 0; x < W; x++) {
      const k = y * W + x,
        r = P[y * W + Math.min(x + 1, W - 1)],
        l = P[y * W + Math.max(x - 1, 0)],
        d = P[Math.min(y + 1, Hh - 1) * W + x],
        u = P[Math.max(y - 1, 0) * W + x];
      const n = norm(cross(sub(d, u), sub(r, l)));
      v.push(...P[k], ...n, x / (W - 1), y / (Hh - 1));
      if (x + 1 < W && y + 1 < Hh) id.push(k, k + 1, k + W, k + 1, k + W + 1, k + W);
    }
  return { v, i: id };
}
/** the mask's two ties, streaming from the knot */
export function ties(ph, p) {
  const kn = add(p.HC, toW(p.H, mul([-0.36, 0.02, -0.08], HS)));
  return [
    [0.0, 0.54, 0.6, 0.03, 0.0],
    [0.42, 0.44, 0.1, -0.09, 0.35],
  ].map(([o, L, rise, drop, tw]) => {
    const NX = 5,
      NY = 20,
      X = [];
    for (let j = 0; j < NY; j++) {
      const u = j / (NY - 1);
      const c = add(add(kn, mul(norm([-1, rise, -0.12]), u * L)), [
        0,
        (o ? -0.04 : 0.04) * (1 - u * 0.5) +
          0.075 * Math.pow(u, 1.1) * Math.sin(TAU * (u * 1.15 - 4 * ph + o)) +
          drop * u * 0.5,
        0.05 * u * Math.sin(TAU * (u * 0.9 - 4 * ph + o + 0.3)),
      ]);
      const a = 0.5 * Math.sin(TAU * (u * 0.8 - 4 * ph + o + tw)),
        w = 0.022 + 0.036 * Math.sin((Math.min(1, u * 1.5) * Math.PI) / 2);
      const wd = [0.12 * Math.sin(a), Math.cos(a), Math.sin(a)];
      for (let i = 0; i < NX; i++) {
        const s = (i / (NX - 1) - 0.5) * 2;
        X.push(
          add(
            add(c, mul(wd, s * w)),
            mul([-1, 0, 0], u > 0.85 ? ((s + 1) * 0.045 * (u - 0.85)) / 0.15 : 0)
          )
        );
      }
    }
    return mesh(X, NX, NY, 4);
  });
}

/** the tail: a tube down its curve, drawn in at the seams between five locks of fur and stepped into tufts */
export function tail(p) {
  const T = p.tail,
    n = T.length,
    V = 88,
    A = 60,
    v = [],
    id = [],
    C = [],
    R = [];
  for (let j = 0; j < V; j++) {
    const t = (j / (V - 1)) * (n - 1),
      i = Math.min(Math.floor(t), n - 2),
      f = t - i,
      g = (k) => T[Math.max(0, Math.min(n - 1, k))];
    const cr = (k) => {
      const a = g(i - 1)[k],
        b = g(i)[k],
        c = g(i + 1)[k],
        d = g(i + 2)[k];
      return (
        0.5 *
        (2 * b +
          (c - a) * f +
          (2 * a - 5 * b + 4 * c - d) * f * f +
          (3 * b - a - 3 * c + d) * f * f * f)
      );
    };
    C.push(p.w([cr(0), cr(1), cr(2)]));
    R.push(Math.max(cr(3), 0.004));
  }
  let N = [0, 1, 0];
  const P = [];
  for (let j = 0; j < V; j++) {
    const t = norm(sub(C[Math.min(j + 1, V - 1)], C[Math.max(j - 1, 0)]));
    N = orth(N, t);
    const M = cross(t, N),
      u = j / (V - 1);
    for (let i = 0; i <= A; i++) {
      const a = i / A,
        k = a * 5 + u * 1.1,
        s = k - Math.floor(k),
        seam = Math.pow(Math.abs(2 * s - 1), 3),
        step = (u * 5.2 + 0.37 * Math.floor(k)) % 1;
      const grow = Math.min(1, Math.max(0, (u - 0.16) * 2.4)) * (1 - 0.5 * u);
      const r = R[j] * (1 + grow * (0.06 - 0.15 * seam + 0.15 * (step * step - 0.35) * (1 - seam)));
      const th = a * TAU;
      P.push(add(C[j], add(mul(N, Math.cos(th) * r), mul(M, Math.sin(th) * r))));
    }
  }
  const W = A + 1;
  for (let j = 0; j < V; j++)
    for (let i = 0; i < W; i++) {
      const k = j * W + i,
        l = P[j * W + ((i + A - 1) % A)],
        r = P[j * W + ((i + 1) % A)],
        u = P[Math.max(j - 1, 0) * W + i],
        d = P[Math.min(j + 1, V - 1) * W + i];
      let nn = norm(cross(sub(r, l), sub(d, u)));
      if (dot(nn, sub(P[k], C[j])) < 0) nn = mul(nn, -1);
      v.push(...P[k], ...nn, i / A, j / (V - 1));
      if (i < A && j + 1 < V) id.push(k, k + 1, k + W, k + 1, k + W + 1, k + W);
    }
  return { v, i: id };
}
