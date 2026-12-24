function heapOf(n) {
  const K = new Float32Array(n),
    I = new Int32Array(n);
  let m = 0;
  return {
    get size() {
      return m;
    },
    push(k, i) {
      let c = m++;
      while (c) {
        const p = (c - 1) >> 1;
        if (K[p] <= k) break;
        K[c] = K[p];
        I[c] = I[p];
        c = p;
      }
      K[c] = k;
      I[c] = i;
    },
    key: 0,
    pop() {
      this.key = K[0];
      const r = I[0],
        k = K[--m],
        i = I[m];
      let p = 0;
      for (;;) {
        let c = 2 * p + 1;
        if (c >= m) break;
        if (c + 1 < m && K[c + 1] < K[c]) c++;
        if (K[c] >= k) break;
        K[p] = K[c];
        I[p] = I[c];
        p = c;
      }
      K[p] = k;
      I[p] = i;
      return r;
    },
  };
}
const soften = (a, w, h, r, n) => {
  const t = new Float32Array(a.length),
    s = 2 * r + 1;
  for (let q = 0; q < n; q++) {
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let v = 0;
      for (let x = -r; x <= r; x++) v += a[o + Math.max(0, x)];
      for (let x = 0; x < w; x++) {
        t[o + x] = v / s;
        v += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let y = -r; y <= r; y++) v += t[Math.max(0, y) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = v / s;
        v += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x];
      }
    }
  }
  return a;
};
/* Arrival of the front at every point, 0 to 1, from the relief itself. First along the figure's own joined-up line from where it begins; then out over
   the ground as an eikonal front: quick in the low places, slow on what stands up and slowest on a climb, a little quicker downhill than up */
function flowOf(skill, a, hi) {
  const w = W >> 1,
    h = H >> 1,
    n = w * h,
    ink = new Uint8Array(n),
    z = new Float32Array(n);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const j = (y * 2 * W + x * 2) * 4;
      ink[y * w + x] = a[j + 2] > 0.5 ? 1 : 0;
      z[y * w + x] = Math.max(a[j], hi[j]);
    }
  const st = startOf(skill, a),
    s = (st[1] >> 1) * w + (st[0] >> 1),
    N8 = [1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w],
    L8 = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142],
    D = new Float32Array(n).fill(1e9),
    edge = (i) => {
      const x = i % w;
      return x < 1 || x > w - 2 || i < w || i >= n - w;
    };
  const run = (gap) => {
    D.fill(1e9);
    const q = heapOf(n * 3);
    D[s] = 0;
    q.push(0, s);
    let c = 0;
    while (q.size) {
      const i = q.pop();
      if (q.key > D[i] || edge(i)) continue;
      if (ink[i]) c++;
      for (let k = 0; k < 8; k++) {
        const j = i + N8[k];
        if (!ink[j] && !gap) continue;
        const v = Math.fround(D[i] + L8[k] * (ink[j] ? 1 : gap));
        if (v < D[j]) {
          D[j] = v;
          q.push(v, j);
        }
      }
    }
    return c;
  };
  let all = 0;
  for (let i = 0; i < n; i++) all += ink[i];
  const line = new Uint8Array(n);
  if (run(0) < 0.3 * all) run(6);
  let far = 0;
  for (let i = 0; i < n; i++)
    if (ink[i] && D[i] < 1e8) {
      line[i] = 1;
      if (D[i] > far) far = D[i];
    }
  soften(z, w, h, 5, 2);
  const slow = new Float32Array(n);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x,
        g = Math.hypot(z[i + 1] - z[i - 1], z[i + w] - z[i - w]);
      const wob =
        1 +
        0.34 *
          Math.sin(x * 0.027 + 1.9 * Math.sin(y * 0.017 + 0.6) + 0.8) *
          Math.sin(y * 0.031 + 1.6 * Math.sin(x * 0.019 + 2)) +
        0.1 * Math.sin(x * 0.071 + y * 0.043);
      slow[i] = (1 + 2.2 * Math.max(0, z[i]) + 16 * g) * wob;
    }
  const T = new Float32Array(n).fill(1e9),
    done = new Uint8Array(n),
    q = heapOf(n * 5);
  for (let i = 0; i < n; i++)
    if (line[i]) {
      T[i] = (0.3 * w * D[i]) / far;
      q.push(T[i], i);
    }
  while (q.size) {
    const i = q.pop();
    if (done[i]) continue;
    done[i] = 1;
    if (edge(i)) continue;
    for (let k = 0; k < 4; k++) {
      const j = i + N8[k];
      if (done[j] || line[j] || edge(j)) continue;
      const f = slow[j],
        p = Math.min(T[j - 1], T[j + 1]),
        up = T[j - w],
        dn = T[j + w],
        g = up + 0.8 * f <= dn + 1.25 * f ? 0.8 : 1.25,
        r = g === 0.8 ? up : dn;
      let t = Math.min(p + f, r + g * f);
      const A = 1 + 1 / (g * g),
        B = p + r / (g * g),
        C = p * p + (r * r) / (g * g) - f * f,
        d = B * B - A * C;
      if (d > 0) {
        const v = (B + Math.sqrt(d)) / A;
        if (v >= p && v >= r) t = v;
      }
      if (t < T[j]) {
        T[j] = t;
        q.push(t, j);
      }
    }
  }
  let top = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const v = T[y * w + x];
      if (v < 1e8 && v > top) top = v;
    }
  for (let i = 0; i < n; i++)
    T[i] = line[i] ? 0.02 + 0.34 * (D[i] / far) : 0.31 + 0.69 * Math.min(1, T[i] / top);
  soften(T, w, h, 2, 2);
  const o = new Float32Array(n * 4),
    G = soften(Float32Array.from(T), w, h, 2, 2);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        l = Math.max(0, x - 1),
        r = Math.min(w - 1, x + 1),
        u = Math.max(0, y - 1),
        d = Math.min(h - 1, y + 1),
        gx = ((G[y * w + r] - G[y * w + l]) / (r - l)) * w,
        gy = ((G[u * w + x] - G[d * w + x]) / (d - u)) * w,
        g = Math.hypot(gx, gy);
      o[i * 4] = T[i];
      o[i * 4 + 1] = 1 / Math.max(g, 0.12);
      o[i * 4 + 2] = gx / (g + 1e-6);
      o[i * 4 + 3] = gy / (g + 1e-6);
    }
  return o;
}
const orders = {},
  starts = {},
  STARTS = { circle: [272, 743], quad: [225, 216], trans: [96, 440], detail: [180, 1050] };
function startOf(skill, a) {
  if (starts[skill]) return starts[skill];
  const [X, Y] = SKILLS[skill].c,
    g = SKILLS[skill].start ||
      STARTS[skill] || [Math.max(FX0 + 30, X - 300), Math.min(FY1 - 40, Y + 240)];
  const w = W >> 2,
    h = H >> 2,
    on = new Int32Array(w * h),
    L = [0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let k = 0; k < 16; k++)
        if (a[((y * 4 + (k >> 2)) * W + x * 4 + (k & 3)) * 4 + 2] > 0.7) {
          on[y * w + x] = -1;
          break;
        }
  for (let i = 0; i < w * h; i++)
    if (on[i] === -1) {
      const q = [i],
        id = L.length;
      let c = 0;
      on[i] = id;
      while (q.length) {
        const j = q.pop(),
          x = j % w;
        c++;
        for (const d of [1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w]) {
          const m = j + d;
          if (m >= 0 && m < w * h && Math.abs((m % w) - x) < 2 && on[m] === -1) {
            on[m] = id;
            q.push(m);
          }
        }
      }
      L.push(c);
    }
  const main = Math.max(...L) * 0.5; // never a letter: only a line that is a good part of the figure
  let b = 1e9,
    s = g;
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2)
      if (a[(y * W + x) * 4 + 2] > 0.7 && L[Math.max(0, on[(y >> 2) * w + (x >> 2)])] >= main) {
        const q = Math.hypot(x - g[0], y - g[1]);
        if (q < b) {
          b = q;
          s = [x, y];
        }
      }
  return (starts[skill] = s);
}
function order(skill, a) {
  if (orders[skill]) return orders[skill];
  const w = W >> 1,
    h = H >> 1,
    n = w * h,
    D = new Float32Array(n).fill(1e9),
    on = new Uint8Array(n),
    st = startOf(skill, a),
    s = (st[1] >> 1) * w + (st[0] >> 1),
    N8 = [1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) on[y * w + x] = a[(y * 2 * W + x * 2) * 4 + 2] > 0.5 ? 1 : 0;
  const q = heapOf(n * 4);
  D[s] = 0;
  q.push(0, s);
  let top = 1;
  while (q.size) {
    const i = q.pop(),
      x = i % w;
    if (q.key > D[i] || x < 1 || x > w - 2 || i < w || i >= n - w) continue;
    if (on[i]) top = D[i];
    for (let k = 0; k < 8; k++) {
      const j = i + N8[k],
        v = Math.fround(D[i] + (k > 3 ? 1.4142 : 1) * (on[j] ? 1 : 7));
      if (v < D[j]) {
        D[j] = v;
        q.push(v, j);
      }
    }
  }
  for (let i = 0; i < n; i++) D[i] = Math.min(1, D[i] / top);
  return (orders[skill] = D);
}
/* the grounds of the three platinums, cut round the figure */
function platGround(skill, v) {
  const [X, Y] = SKILLS[skill].c,
    g = new Face();
  if (v === 2)
    g.lay(
      (c) => {
        inField(c);
        c.lineWidth = 2.5;
        for (let k = 0; k < 92; k++) {
          const r0 = 10 + k * 11;
          c.beginPath();
          for (let i = 0; i <= 720; i++) {
            const a = (i / 720) * 2 * Math.PI,
              r = r0 + 4.6 * Math.cos(36 * a) * (k % 2 ? 1 : -1);
            c.lineTo(X + r * Math.cos(a), Y + r * Math.sin(a));
          }
          c.stroke();
        }
      },
      { h: 0.05, w: 1.6, mode: "cut", eng: true }
    );
  if (v === 3)
    g.lay(
      (c) => {
        inField(c);
        c.lineWidth = 2;
        for (let i = 0; i < 300; i++) {
          const a = (i / 300) * 2 * Math.PI;
          c.beginPath();
          c.moveTo(X + 24 * Math.cos(a), Y + 24 * Math.sin(a));
          c.lineTo(X + 1000 * Math.cos(a), Y + 1000 * Math.sin(a));
          c.stroke();
        }
      },
      { h: 0.02, w: 1.4, mode: "cut" }
    );
  return g;
}
const BEST = "A4c"; // the platinum used until the founder picks
const kindOf = (rank) => (rank === 4 ? BEST : "A" + rank);
/* a face as plain numbers; the pictures are made from it */
function rawFace(skill, kind) {
  if (kind === "A4") kind = BEST;
  const fam = kind[0] === "A" ? "A" : "B",
    rank = +kind[1],
    n = W * H;
  if (skill === "back") {
    const f = new Face();
    frame(f, rank);
    f.lay(
      (c) => {
        rr(c, FX0, FY1 - 40, FX1 - FX0, 330, 26);
        c.fill();
      },
      { h: 0.02, w: 6, mode: "cut" }
    );
    f.lay(
      (c) => {
        c.lineWidth = 4;
        for (let k = 0; k < 40; k++) {
          const q = (k / 40) * 2 * Math.PI;
          c.beginPath();
          for (let i = 0; i <= 100; i++) {
            const a = (i / 100) * 2 * Math.PI;
            c.lineTo(
              520 + 175 * Math.cos(q) + 175 * Math.cos(a),
              588 + 175 * Math.sin(q) + 175 * Math.sin(a)
            );
          }
          c.stroke();
        }
      },
      { h: 0.1, w: 2.4, mode: "cut" }
    );
    box(f.h, 1);
    const a = new Float32Array(n * 4),
      b = new Float32Array(n * 4),
      wide = box(Float32Array.from(f.h), 12);
    for (let i = 0; i < n; i++) {
      a[i * 4] = f.h[i];
      b[i * 4 + 2] = wide[i];
      b[i * 4 + 3] = 9;
    }
    return { a, b };
  }
  const f = makeFace(skill, rank, fam),
    v = "abc".indexOf(kind[2]) + 1;
  if (v > 1) {
    const g = platGround(skill, v);
    box(g.h, 1);
    const h = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = 1 - f.b[i * 4];
      h[i] = f.a[i * 4] += g.h[i] * k;
      if (v === 2 && f.a[i * 4 + 1]) f.a[i * 4 + 3] = g.eng[i] * k;
    }
    box(h, 12);
    for (let i = 0; i < n; i++) f.b[i * 4 + 2] = h[i];
  }
  return f;
}
