// The second half of the math cards: Advanced Math, data, and geometry. Every picture is built from its own numbers.
/** sets the height of every point inside a shape by a rule of its own: true planes, ripples, domes. add: laid on top of what is there */
function ma_surf(f, draw, fn, { art = true, add = false, keep = false } = {}) {
  cx.save();
  cx.clearRect(0, 0, W, H);
  cx.fillStyle = cx.strokeStyle = "#fff";
  cx.lineCap = "round";
  cx.lineJoin = "round";
  draw(cx);
  cx.restore();
  const px = cx.getImageData(0, 0, W, H).data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        a = px[i * 4 + 3] / 255;
      if (a <= 0) continue;
      const v = fn(x, y);
      if (add) f.h[i] += v * a;
      else if (a > 0.5) {
        f.h[i] = v;
        if (!keep) f.ink[i] = 0;
      }
      if (art) f.art[i] = Math.max(f.art[i], a);
    }
  return f;
}
/** sets a line of math: ^{} raises, _{} lowers, √{} puts a root over, [a|b] stacks a fraction. Returns its width */
function ma_run(c, s, x, y, z, go) {
  let X = x;
  const close = (i, o, e) => {
    let d = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === o) d++;
      if (s[j] === e && --d === 0) return j;
    }
    return s.length;
  };
  for (let i = 0; i < s.length; ) {
    const k = s[i];
    if ((k === "^" || k === "_") && s[i + 1] === "{") {
      const j = close(i + 1, "{", "}");
      X +=
        ma_run(
          c,
          s.slice(i + 2, j),
          X + z * 0.03,
          y + (k === "^" ? -0.38 : 0.2) * z,
          z * 0.64,
          go
        ) +
        z * 0.04;
      i = j + 1;
    } else if (k === "√" && s[i + 1] === "{") {
      const j = close(i + 1, "{", "}"),
        a = X + z * 0.44,
        w = ma_run(c, s.slice(i + 2, j), a, y, z, go);
      if (go) {
        c.save();
        c.lineCap = "round";
        c.lineJoin = "round";
        c.lineWidth = Math.max(2.6, z * 0.065);
        c.beginPath();
        c.moveTo(X + z * 0.04, y - z * 0.27);
        c.lineTo(X + z * 0.13, y - z * 0.33);
        c.lineTo(X + z * 0.25, y + z * 0.06);
        c.lineTo(X + z * 0.42, y - z * 0.78);
        c.lineTo(a + w + z * 0.06, y - z * 0.78);
        c.stroke();
        c.restore();
      }
      X = a + w + z * 0.1;
      i = j + 1;
    } else if (k === "[") {
      const j = close(i, "[", "]"),
        [p, q] = s.slice(i + 1, j).split("|"),
        zz = z * 0.72,
        a = ma_run(c, p, 0, 0, zz, false),
        b = ma_run(c, q, 0, 0, zz, false),
        w = Math.max(a, b) + z * 0.14;
      ma_run(c, p, X + (w - a) / 2, y - z * 0.42, zz, go);
      ma_run(c, q, X + (w - b) / 2, y + z * 0.36, zz, go);
      if (go) {
        c.save();
        c.lineWidth = z * 0.07;
        c.beginPath();
        c.moveTo(X, y - z * 0.27);
        c.lineTo(X + w, y - z * 0.27);
        c.stroke();
        c.restore();
      }
      X += w;
      i = j + 1;
    } else {
      let j = i;
      while (j < s.length && !(("^_√".includes(s[j]) && s[j + 1] === "{") || s[j] === "[")) j++;
      const t = s.slice(i, j);
      c.font = `400 ${z}px Stix`;
      if (go) {
        c.textAlign = "left";
        c.fillText(t, X, y);
        c.lineWidth = Math.max(1.6, z * 0.022);
        c.strokeText(t, X, y);
      }
      X += c.measureText(t).width;
      i = j;
    }
  }
  return X - x;
}
const ma_tx = (c, s, x, y, z) => ma_run(c, s, x - ma_run(c, s, 0, 0, z, false) / 2, y, z, true);
const ma_label = (f, s, x, y, z, o = {}) =>
  f.lay((c) => ma_tx(c, s, x, y, z), { h: 0.34, w: 5, ink: "fill", art: true, ...o });
/** a quiet, low tablet for words to stand on, centred on x, y */
const ma_slab = (f, x, y, w, h, r = 18, base = 0.02) =>
  f.lay(
    (c) => {
      inField(c);
      rr(c, x - w / 2, y - h / 2, w, h, r);
      c.fill();
    },
    { h: 0.07, w: 8, mode: "over", base, art: true }
  );
const ma_rect =
  (x, y, w, h, r = 4) =>
  (c) => {
    rr(c, x, y, w, h, r);
    c.fill();
  };
const ma_dots = (ps, r) => (c) => {
  for (const [x, y] of ps) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
};
const ma_NODE = { h: 0.4, w: 20, art: true, ink: "fill" };
/** a measured length: a line with an arrow at each end */
const ma_dim = (f, a, b, w = 7) =>
  f.lay(
    (c) => {
      const q = Math.atan2(b[1] - a[1], b[0] - a[0]),
        d = [18 * Math.cos(q), 18 * Math.sin(q)],
        n = [-22 * Math.sin(q), 22 * Math.cos(q)];
      stroke(c, w, [
        [a[0] + d[0], a[1] + d[1]],
        [b[0] - d[0], b[1] - d[1]],
      ]);
      arrowAt(c, a[0] + d[0], a[1] + d[1], q + Math.PI, 0.9);
      arrowAt(c, b[0] - d[0], b[1] - d[1], q, 0.9);
      for (const p of [a, b])
        stroke(c, w * 0.8, [
          [p[0] - n[0], p[1] - n[1]],
          [p[0] + n[0], p[1] + n[1]],
        ]);
    },
    { h: 0.28, w: 4, art: true, ink: "fill" }
  );

/* ---- Factoring and expanding: the rectangle x + 3 by x + 2, opened into its tiles ---- */
function ma_factor(f) {
  ma_slab(f, 520, 486, 846, 784, 20);
  ma_slab(f, 520, 986, 720, 152);
  const u = 87,
    x = 376,
    g = 24,
    X0 = 238,
    Y0 = 256,
    X1 = X0 + x + g,
    Y1 = Y0 + x + g,
    t = (a, b, w, h, base, hh, bw) =>
      f.lay(ma_rect(a + 2.5, b + 2.5, w - 5, h - 5, 7), EDGE(base, hh, bw, { inkW: 3 }));
  t(X0, Y0, x, x, 0.2, 0.36, 26);
  f.lay(
    (c) => {
      for (let k = 0; k < 9; k++) {
        const o = 34 + k * 9;
        c.lineWidth = 3;
        rr(c, X0 + o, Y0 + o, x - 2 * o, x - 2 * o, 5);
        c.stroke();
      }
    },
    { h: 0.07, w: 1.8, mode: "cut", eng: true }
  );
  for (let i = 0; i < 3; i++) {
    t(X1 + i * u, Y0, u, x, 0.14, 0.26, 15);
    for (let j = 0; j < 2; j++) t(X1 + i * u, Y1 + j * u, u, u, 0.08, 0.24, 17);
  }
  for (let j = 0; j < 2; j++) t(X0, Y1 + j * u, x, u, 0.14, 0.26, 15);
  f.lay(
    (c) => {
      for (let i = 0; i < 3; i++)
        for (const s of [0, 1])
          for (let k = 0; k < 7; k++) {
            const y = Y0 + (s ? x - 26 - k * 12 : 26 + k * 12);
            stroke(c, 3, [
              [X1 + i * u + 20, y],
              [X1 + i * u + u - 20, y],
            ]);
          }
      for (let j = 0; j < 2; j++)
        for (const s of [0, 1])
          for (let k = 0; k < 7; k++) {
            const q = X0 + (s ? x - 26 - k * 12 : 26 + k * 12);
            stroke(c, 3, [
              [q, Y1 + j * u + 20],
              [q, Y1 + j * u + u - 20],
            ]);
          }
    },
    { h: 0.06, w: 1.8, mode: "cut", eng: true }
  );
  ma_label(f, "x^{2}", X0 + x / 2 + 4, Y0 + x / 2 + 40, 142);
  for (let i = 0; i < 3; i++) {
    ma_label(f, "x", X1 + (i + 0.5) * u - 2, Y0 + x / 2 + 19, 82);
    for (let j = 0; j < 2; j++)
      ma_label(f, "1", X1 + (i + 0.5) * u - 3, Y1 + (j + 0.5) * u + 20, 62);
  }
  for (let j = 0; j < 2; j++) ma_label(f, "x", X0 + x / 2, Y1 + (j + 0.5) * u + 19, 82);
  const ty = Y0 - 34,
    lx = X0 - 34;
  ma_dim(f, [X0, ty], [X0 + x, ty]);
  ma_dim(f, [X1, ty], [X1 + 3 * u, ty]);
  ma_dim(f, [lx, Y0], [lx, Y0 + x]);
  ma_dim(f, [lx, Y1], [lx, Y1 + 2 * u]);
  ma_label(f, "x", X0 + x / 2, ty - 30, 88);
  ma_label(f, "3", X1 + 1.5 * u, ty - 32, 80);
  ma_label(f, "x", lx - 50, Y0 + x / 2 + 18, 88);
  ma_label(f, "2", lx - 52, Y1 + u + 27, 80);
  ma_label(f, "x^{2} + 5x + 6", 520, 1020, 118);
}

/* ---- Rational expressions: a fraction in stone; the matching pair slides out ---- */
function ma_ratexp(f) {
  seed = 41;
  const w = 448,
    h = 196,
    xs = 112,
    off = 352,
    ys = [112, 320, 622, 830],
    T = ["x − 3", "x + 2", "x + 2", "x + 5"];
  const bar = 546;
  // where the pair stood: an empty bed, scored by the sliding
  for (const k of [1, 2]) {
    const y = ys[k];
    f.lay(ma_rect(xs + 8, y + 8, off + 60, h - 16, 6), {
      h: 0.05,
      w: 8,
      mode: "over",
      base: 0.02,
      art: true,
    });
    f.lay(
      (c) => {
        for (let i = 0; i < 11; i++) {
          const yy = y + 24 + i * 14.8;
          if (Math.abs(yy - y - h / 2) > 26)
            stroke(c, 3.4, [
              [xs + 40 + ran(0, 70), yy],
              [xs + off - 6, yy],
            ]);
        }
      },
      { h: 0.07, w: 2, mode: "cut" }
    );
    f.lay(
      (c) => {
        c.setLineDash([15, 17]);
        c.lineWidth = 6;
        rr(c, xs + 6, y + 6, w - 12, h - 12, 6);
        c.stroke();
      },
      { h: 0.16, w: 3, art: true, ink: "fill" }
    );
    f.lay(
      (c) => {
        stroke(c, 15, [
          [xs + 70, y + h / 2],
          [xs + off - 66, y + h / 2],
        ]);
        arrowAt(c, xs + off - 58, y + h / 2, 0, 1.9);
      },
      { h: 0.3, w: 8, art: true, ink: "fill" }
    );
  }
  ys.forEach((y, k) => {
    const m = k === 1 || k === 2,
      x = xs + (m ? off : 0),
      b = m ? 0.36 : 0.16;
    f.lay(ma_rect(x, y, w, h, 8), EDGE(b, 0.2, 14, { inkW: 7 }));
    f.lay(ma_rect(x + 26, y + 26, w - 52, h - 52, 6), {
      h: m ? 0.12 : 0.1,
      w: 9,
      art: true,
      ink: m ? "edge" : null,
      inkW: 2,
    });
    f.lay(
      (c) => {
        for (let i = 0; i < 74; i++) {
          const s = i % 4,
            a = s < 2 ? x + ran(14, w - 14) : x + (s === 2 ? ran(8, 19) : w - ran(8, 19)),
            q = s < 2 ? y + (s ? ran(8, 19) : h - ran(8, 19)) : y + ran(14, h - 14);
          stroke(c, 3, [
            [a, q],
            s < 2 ? [a + ran(-2, 2), q + ran(-5, 5)] : [a + ran(-5, 5), q + ran(-2, 2)],
          ]);
        }
        for (let i = 0; i < 26; i++) {
          const a = x + ran(40, w - 56),
            q = y + (i % 2 ? ran(36, 50) : h - ran(36, 50));
          stroke(c, 2.6, [
            [a, q],
            [a + ran(6, 16), q + ran(-3, 3)],
          ]);
        }
      },
      { h: 0.06, w: 1.8, mode: "cut" }
    );
    ma_label(f, T[k], x + w / 2, y + h / 2 + 38, 128, { h: 0.3, w: 7 });
  });
  f.lay(ma_rect(94, bar, w + 36, 46, 6), EDGE(0.3, 0.24, 14));
  f.lay(
    (c) => {
      stroke(c, 4, [
        [112, bar + 14],
        [94 + w + 18, bar + 14],
      ]);
      stroke(c, 4, [
        [112, bar + 32],
        [94 + w + 18, bar + 32],
      ]);
    },
    { h: 0.08, w: 2, mode: "cut", eng: true }
  );
  f.lay(ma_rect(94, bar, w + 36, 46, 6), { h: 0, w: 4, ink: "fill", art: true });
}

/* ---- Radicals: the spiral of Theodorus. Each step adds one unit at a right angle, so the spokes are the roots of 2, 3, 4 ... 17 ---- */
function ma_radical(f) {
  const N = 16,
    rot = -62 * RAD,
    raw = [[1, 0]];
  let q = 0;
  const ang = [0];
  for (let n = 1; n <= N; n++) {
    q += Math.atan(1 / Math.sqrt(n));
    ang.push(q);
    raw.push([Math.sqrt(n + 1) * Math.cos(q), Math.sqrt(n + 1) * Math.sin(q)]);
  }
  const R = raw.map(([x, y]) => [
      x * Math.cos(rot) - y * Math.sin(rot),
      -(x * Math.sin(rot) + y * Math.cos(rot)),
    ]),
    all = [[0, 0], ...R],
    lo = [0, 1].map((k) => Math.min(...all.map((p) => p[k]))),
    hi = [0, 1].map((k) => Math.max(...all.map((p) => p[k])));
  const u = Math.min(828 / (hi[0] - lo[0]), 838 / (hi[1] - lo[1])),
    O = [520 - (u * (lo[0] + hi[0])) / 2, 520 - (u * (lo[1] + hi[1])) / 2],
    P = R.map(([x, y]) => [O[0] + u * x, O[1] + u * y]);
  ma_radical.O = O;
  ma_radical.P = P;
  ma_radical.u = u;
  for (let n = 1; n <= N; n++) {
    const A = P[n - 1],
      B = P[n];
    f.lay(
      (c) => {
        poly(c, [O, A, B]);
        c.fill();
      },
      { h: 0.1, w: 9, mode: "over", base: 0.04 + 0.032 * n, art: true, ink: "edge", inkW: 2 }
    );
    f.lay(
      (c) => {
        poly(c, [O, A, B]);
        c.clip();
        c.lineWidth = 2.6;
        const m = Math.hypot(A[0] - O[0], A[1] - O[1]);
        for (let k = 1; k < 5; k++) {
          const s = 1 - (k * 8 + 6) / m;
          if (s > 0.5)
            stroke(c, 2.6, [
              [O[0] + (A[0] - O[0]) * s, O[1] + (A[1] - O[1]) * s],
              [O[0] + (B[0] - O[0]) * s, O[1] + (B[1] - O[1]) * s],
            ]);
        }
      },
      { h: 0.05, w: 1.5, mode: "cut", eng: true }
    );
  }
  f.lay(
    (c) => {
      for (let n = 0; n <= N; n++) stroke(c, n === 0 || n === N ? 10 : 7, [O, P[n]]);
    },
    { h: 0.2, w: 4, art: true, ink: "fill" }
  );
  f.lay((c) => {
    stroke(c, 17, P);
  }, LINE(17));
  f.lay(ma_dots(P, 13), { h: 0.24, w: 13, art: true, ink: "fill" });
  f.lay(ma_dots([O], 17), { h: 0.4, w: 17, art: true, ink: "fill" });
  for (let n = 1; n <= N; n++) {
    const A = P[n - 1],
      B = P[n],
      m = [(A[0] + B[0]) / 2 - O[0], (A[1] + B[1]) / 2 - O[1]],
      l = Math.hypot(...m),
      z = u * (n < 3 ? 0.27 : n < 9 ? 0.36 : 0.35),
      d = n < 3 ? 0.64 : 1 - (u * 0.5 + 6) / l,
      t = Number.isInteger(Math.sqrt(n + 1)) ? String(Math.sqrt(n + 1)) : `√{${n + 1}}`;
    ma_label(f, t, O[0] + m[0] * d, O[1] + m[1] * d + z * 0.33, z, { h: 0.26, w: 3.4 });
  }
  ma_slab(f, 520, 1026, 400, 114);
  ma_label(f, "√{x} = x^{1∕2}", 520, 1054, 92);
}

/* ---- Solving quadratics: a dolphin leaves the water at one place and meets it again at one other ---- */
function ma_solvequad(f) {
  const u = 110,
    X = 520 - 0.5 * u,
    Y = 704,
    k = 0.7,
    at = (x) => [X + x * u, Y - k * (6 + x - x * x) * u],
    A = at(-2),
    B = at(3),
    e = 0.27;
  hills(f, [
    [
      [
        [60, 420],
        [150, 372],
        [230, 292],
        [290, 330],
        [372, 258],
        [470, 356],
        [560, 330],
        [650, 384],
        [760, 318],
        [830, 268],
        [900, 330],
        [980, 350],
      ],
      0,
      [
        [
          [230, 292],
          [222, 350],
          [250, 410],
        ],
        [
          [372, 258],
          [360, 330],
          [396, 392],
          [384, 440],
        ],
        [
          [830, 268],
          [820, 330],
          [850, 390],
        ],
        [
          [760, 318],
          [752, 372],
        ],
      ],
    ],
    [
      [
        [60, 474],
        [240, 452],
        [420, 470],
        [640, 456],
        [800, 474],
        [980, 462],
      ],
      0.07,
      null,
    ],
  ]);
  for (const [x, h] of [
    [116, 150],
    [168, 116],
    [214, 92],
    [936, 160],
    [884, 118],
    [842, 88],
  ])
    pine(f, x, 500, h, 0.16);
  const wave = (x, y) => {
    let z = 0;
    for (const p of [A, B]) {
      const d = Math.hypot(x - p[0], (y - p[1]) / e);
      z += Math.cos((2 * Math.PI * d) / 62) * Math.exp(-d / 150);
    }
    return 0.12 + 0.085 * z * Math.min(1, Math.max(0, (y - 505) / 60));
  };
  ma_surf(
    f,
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, 496, 920, 640);
      c.fill();
    },
    wave
  );
  f.lay(
    (c) => {
      inField(c);
      stroke(c, 5, [
        [60, 496],
        [980, 496],
      ]);
    },
    { h: 0.08, w: 2.5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      inField(c);
      for (const p of [A, B])
        for (const [r, w] of [
          [62, 7],
          [124, 5.5],
          [186, 4],
        ]) {
          c.lineWidth = w;
          c.beginPath();
          c.ellipse(p[0], p[1], r, r * e, 0, 0, 7);
          c.stroke();
        }
    },
    { h: 0.08, w: 3, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.setLineDash([4, 15]);
      stroke(c, 7, [
        [110, Y],
        [930, Y],
      ]);
    },
    { h: 0.16, w: 3.4, art: true, ink: "fill" }
  ); // the surface, where the height is 0
  f.lay(
    (c) => {
      let l = 0,
        o = at(-2);
      for (let i = 1; i <= 1500; i++) {
        const q = at(-2 + i / 300);
        l += Math.hypot(q[0] - o[0], q[1] - o[1]);
        o = q;
        if (l > 27) {
          l -= 27;
          c.beginPath();
          c.arc(...q, 8, 0, 7);
          c.fill();
        }
      }
    },
    { h: 0.36, w: 8, art: true, ink: "fill" }
  ); // the leap itself
  for (const [p, s] of [
    [A, -1],
    [B, 1],
  ])
    f.lay(
      (c) => {
        for (const [a, l, r] of [
          [62, 74, 8],
          [84, 98, 9],
          [104, 88, 7.5],
          [128, 66, 7],
          [40, 52, 6],
        ]) {
          const q = (s > 0 ? 180 - a : a) * RAD;
          c.beginPath();
          c.ellipse(
            p[0] + l * Math.cos(q) * 0.9,
            p[1] - l * Math.sin(q),
            r,
            r * 1.35,
            Math.PI / 2 - q,
            0,
            7
          );
          c.fill();
        }
      },
      { h: 0.24, w: 8, art: true, ink: "fill" }
    ); // what it throws up
  f.lay(ma_dots([A, B], 24), ma_NODE);
  // the dolphin: its spine lies along the same parabola
  const W0 = [
      [0, 9],
      [0.1, 13],
      [0.28, 32],
      [0.48, 56],
      [0.66, 64],
      [0.8, 54],
      [0.88, 40],
      [0.915, 22],
      [1, 8],
    ],
    wd = (t) => {
      let i = 0;
      while (i < W0.length - 2 && t > W0[i + 1][0]) i++;
      const [p, q] = [W0[i], W0[i + 1]],
        z = (t - p[0]) / (q[0] - p[0]);
      return (
        p[1] +
        (q[1] - p[1]) * (i === 7 || i === 0 ? z : ((1 - Math.cos(z * Math.PI)) / 2) * 0.5 + z * 0.5)
      );
    };
  const sp = (() => {
    const L = [];
    let l = 0;
    for (let i = 0; i <= 400; i++) {
      const x = -1.12 + (3.42 * i) / 400,
        q = at(x),
        m = k * (2 * x - 1),
        h = Math.hypot(1, m);
      if (i) l += Math.hypot(q[0] - L[i - 1].q[0], q[1] - L[i - 1].q[1]);
      L.push({ q, l, n: [m / h, -1 / h], t: [1 / h, m / h] });
    }
    L.forEach((o) => (o.u = o.l / l));
    return (t, o = 0, d = 0) => {
      const e = L.find((z) => z.u >= t) ?? L[400];
      return [e.q[0] + e.n[0] * o + e.t[0] * d, e.q[1] + e.n[1] * o + e.t[1] * d];
    };
  })();
  const T = range(121).map((i) => i / 120),
    bod = (c) =>
      poly(c, [
        ...T.map((t) => sp(t, wd(t) * 0.96)),
        ...[...T].reverse().map((t) => sp(t, -wd(t) * 1.04)),
      ]),
    curve = (c, L) => {
      c.beginPath();
      c.moveTo(...L[0]);
      for (let i = 1; i < L.length; i += 2) c.quadraticCurveTo(...L[i], ...L[i + 1]);
      c.closePath();
    };
  f.lay(
    (c) => {
      curve(c, [
        sp(0.03, 6),
        sp(0, 26, -30),
        sp(0, 66, -66),
        sp(0, 30, -58),
        sp(0, 0, -34),
        sp(0, -30, -60),
        sp(0, -66, -66),
        sp(0, -26, -30),
        sp(0.03, -6),
      ]);
      c.fill();
    },
    EDGE(0.3, 0.2, 13, { inkW: 4 })
  ); // flukes
  f.lay(
    (c) => {
      curve(c, [sp(0.62, 50), sp(0.55, 92), sp(0.44, 122), sp(0.47, 84), sp(0.44, 40)]);
      c.fill();
    },
    EDGE(0.26, 0.24, 15, { inkW: 4 })
  );
  f.lay(
    (c) => {
      bod(c);
      c.fill();
    },
    EDGE(0.3, 0.56, 58, { inkW: 5 })
  );
  f.lay(
    (c) => {
      curve(c, [sp(0.75, -28), sp(0.68, -80), sp(0.55, -118), sp(0.59, -70), sp(0.62, -34)]);
      c.fill();
    },
    EDGE(0.6, 0.24, 15, { inkW: 4 })
  );
  f.lay(
    (c) => {
      bod(c);
      c.clip();
      c.lineWidth = 4;
      c.beginPath();
      T.filter((t) => t > 0.12 && t < 0.86).forEach((t) =>
        c.lineTo(...sp(t, -wd(t) * (0.34 + 0.2 * Math.sin(t * 9))))
      );
      c.stroke();
      c.lineWidth = 3.4;
      c.beginPath();
      [0.99, 0.95, 0.915, 0.88, 0.85].forEach((t, i) =>
        c.lineTo(...sp(t, [-1, -2, -4, -10, -13][i]))
      );
      c.stroke();
    },
    { h: 0.1, w: 2.2, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(ma_dots([sp(0.845, 10)], 6.5), { h: 0.16, w: 5, mode: "cut", ink: "fill" });
  ma_label(f, "−2", A[0] - 14, Y + 132, 98);
  ma_label(f, "3", B[0], Y + 132, 98);
  ma_label(f, "x^{2} − x − 6 = 0", 520, 1010, 104);
}

/* ---- Radical and rational equations: two ways out of the maze, and one of them is walled up ---- */
function ma_radeq(f) {
  const C = 9,
    R = 8,
    s = 86,
    X0 = 520 - (C * s) / 2,
    Y0 = 236,
    ex = [1, 7],
    N = C * R,
    id = (x, y) => y * C + x;
  let best = null;
  for (let sd = 1; sd < 900; sd++) {
    let r = sd * 7919;
    const rn = () => (r = (r * 16807) % 2147483647) / 2147483647,
      par = Array(N).fill(-1),
      seen = Array(N).fill(false),
      st = [id(4, 0)];
    seen[st[0]] = true;
    while (st.length) {
      const c = st[st.length - 1],
        x = c % C,
        y = (c / C) | 0,
        o = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
          .map(([a, b]) => [x + a, y + b])
          .filter(([a, b]) => a >= 0 && b >= 0 && a < C && b < R && !seen[id(a, b)]);
      if (!o.length) {
        st.pop();
        continue;
      }
      const [a, b] = o[(rn() * o.length) | 0];
      par[id(a, b)] = c;
      seen[id(a, b)] = true;
      st.push(id(a, b));
    }
    const way = (e) => {
        const p = [];
        for (let c = id(e, R - 1); c >= 0; c = par[c]) p.push(c);
        return p.reverse();
      },
      a = way(ex[1]),
      b = way(ex[0]);
    let k = 0;
    while (a[k] === b[k] && k < a.length) k++;
    const la = a.length,
      lb = b.length;
    const sc = -Math.abs(la - 21) - Math.abs(lb - 21) - 1.5 * Math.abs(k - 7);
    if (!best || sc > best.sc) best = { sc, par, a, b, k };
  }
  const { par, a, b, k } = best,
    open = (p, q) => par[p] === q || par[q] === p,
    P = (c) => [X0 + ((c % C) + 0.5) * s, Y0 + (((c / C) | 0) + 0.5) * s],
    W1 = X0 + C * s,
    H1 = Y0 + R * s;
  f.lay(ma_rect(X0 - 24, Y0 - 24, C * s + 48, R * s + 48, 10), {
    h: 0.05,
    w: 8,
    mode: "over",
    base: 0.02,
    art: true,
  });
  const walls = (c) => {
    for (let y = 0; y < R; y++)
      for (let x = 0; x < C; x++) {
        if (x < C - 1 && !open(id(x, y), id(x + 1, y))) {
          c.moveTo(X0 + (x + 1) * s, Y0 + y * s);
          c.lineTo(X0 + (x + 1) * s, Y0 + (y + 1) * s);
        }
        if (y < R - 1 && !open(id(x, y), id(x, y + 1))) {
          c.moveTo(X0 + x * s, Y0 + (y + 1) * s);
          c.lineTo(X0 + (x + 1) * s, Y0 + (y + 1) * s);
        }
      }
  };
  const rim = (c) => {
    c.moveTo(X0 + 4 * s, Y0);
    c.lineTo(X0, Y0);
    c.lineTo(X0, H1);
    c.lineTo(X0 + ex[0] * s, H1);
    c.moveTo(X0 + (ex[0] + 1) * s, H1);
    c.lineTo(X0 + ex[1] * s, H1);
    c.moveTo(X0 + (ex[1] + 1) * s, H1);
    c.lineTo(W1, H1);
    c.lineTo(W1, Y0);
    c.lineTo(X0 + 5 * s, Y0);
  };
  f.lay(
    (c) => {
      c.lineWidth = 27;
      c.lineCap = "butt";
      c.lineJoin = "miter";
      c.lineCap = "square";
      c.beginPath();
      walls(c);
      c.stroke();
    },
    EDGE(0.1, 0.32, 10, { inkW: 1.6 })
  );
  f.lay(
    (c) => {
      c.lineWidth = 40;
      c.lineCap = "square";
      c.lineJoin = "miter";
      c.beginPath();
      rim(c);
      c.stroke();
    },
    EDGE(0.14, 0.36, 12, { inkW: 3 })
  );
  f.lay(
    (c) => {
      c.lineWidth = 3;
      c.beginPath();
      walls(c);
      rim(c);
      c.stroke();
    },
    { h: 0.07, w: 1.8, mode: "cut", eng: true }
  );
  const beads = (L, gap) => {
      const o = [];
      let left = 0;
      for (let i = 1; i < L.length; i++) {
        const [p, q] = [L[i - 1], L[i]],
          l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        let t = left;
        for (; t <= l; t += gap)
          o.push([p[0] + ((q[0] - p[0]) * t) / l, p[1] + ((q[1] - p[1]) * t) / l]);
        left = t - l;
      }
      return o;
    },
    end = P(a[a.length - 1]);
  f.lay(ma_dots(beads([[X0 + 4.5 * s, Y0 - 21.5], ...a.map(P), [end[0], H1 + 1]], 28.6667), 12.5), {
    h: 0.46,
    w: 12.5,
    art: true,
    ink: "fill",
  });
  f.lay((c) => arrowAt(c, end[0], H1 + 46, Math.PI / 2, 1.7), {
    h: 0.4,
    w: 11,
    art: true,
    ink: "fill",
  });
  f.lay(
    ma_dots(
      beads([...b.slice(k - 1).map(P), [P(b[b.length - 1])[0], H1 - 34]], 28.6667).slice(1),
      6.5
    ),
    { h: 0.24, w: 6.5, art: true, ink: "fill" }
  );
  const bx = X0 + ex[0] * s;
  f.lay(
    (c) => {
      for (let r = 0; r < 4; r++)
        for (let q = -1; q < 3; q++) {
          const x = bx - 6 + q * 49 + (r % 2) * 24,
            l = Math.max(bx - 22, x),
            e = Math.min(bx + s + 22, x + 46);
          if (e - l > 8) {
            rr(c, l, H1 - 32 + r * 20, e - l, 17, 3);
            c.fill();
          }
        }
    },
    { h: 0.22, w: 6, mode: "over", base: 0.44, art: true, ink: "fill" }
  );
  ma_slab(f, 520, 148, 470, 112);
  ma_label(f, "√{x + 6} = x", 520, 176, 96);
  ma_slab(f, end[0] + 84, 1024, 92, 112);
  ma_slab(f, bx + s / 2, 1024, 178, 112);
  ma_label(f, "3", end[0] + 84, 1056, 100);
  ma_label(f, "−2", bx + s / 2, 1056, 100);
  f.lay(
    (c) => {
      stroke(c, 11, [
        [bx - 34, 1068],
        [bx + s + 38, 984],
      ]);
    },
    { h: 0.3, w: 5.5, art: true, ink: "fill" }
  );
  ma_radeq.fork = P(a[k - 1]);
}

/* ---- Linear and quadratic systems: a jet of water, y = 5 - x^2, and an arrow, y = x + 3, meet twice ---- */
function ma_linquad(f) {
  seed = 77;
  const u = 152,
    X = 520,
    Y = 944,
    at = (x, y) => [X + x * u, Y - y * u],
    q5 = Math.sqrt(5),
    P = [at(-2, 1), at(1, 4)];
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = 3.4;
      for (let i = -2; i <= 2; i++) stroke(c, 3.4, [at(i, 0), at(i, 6)]);
      for (let i = 1; i <= 5; i++) stroke(c, 3.4, [at(-3, i), at(3, i)]);
    },
    { h: 0.07, w: 2, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      c.beginPath();
      for (let i = 0; i <= 160; i++) {
        const x = -q5 + (2 * q5 * i) / 160;
        c.lineTo(...at(x, 5 - x * x));
      }
      c.closePath();
      c.fill();
    },
    { h: 0.06, w: 12, mode: "over", base: 0.02, art: true }
  );
  // the bowl the water rises from and falls into
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.moveTo(94, Y);
      c.bezierCurveTo(130, 1040, 300, 1090, 380, 1140);
      c.lineTo(660, 1140);
      c.bezierCurveTo(740, 1090, 910, 1040, 946, Y);
      c.closePath();
      c.fill();
    },
    EDGE(0.12, 0.34, 70)
  );
  f.lay(
    (c) => {
      inField(c);
      for (let i = -8; i <= 8; i++) {
        c.beginPath();
        c.moveTo(X + i * 47, Y + 40);
        c.quadraticCurveTo(X + i * 40, 1050, X + i * 17, 1140);
        c.lineWidth = 8;
        c.stroke();
      }
    },
    { h: 0.09, w: 4, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.ellipse(X, Y, 428, 40, 0, 0, 7);
      c.fill();
    },
    EDGE(0.4, 0.2, 13, { inkW: 3.4 })
  );
  const wat = (c) => {
    c.beginPath();
    c.ellipse(X, Y, 398, 27, 0, 0, 7);
  };
  ma_surf(
    f,
    (c) => {
      wat(c);
      c.fill();
    },
    (x, y) => {
      let z = 0;
      for (const s of [-1, 1]) {
        const d = Math.hypot(x - X - s * q5 * u, (y - Y) / 0.2);
        z += Math.cos(d / 9) * Math.exp(-d / 150);
      }
      return 0.42 + 0.05 * z;
    }
  );
  f.lay(
    (c) => {
      wat(c);
      c.lineWidth = 3;
      c.stroke();
      wat(c);
      c.clip();
      for (const s of [-1, 1])
        for (const r of [44, 84, 128]) {
          c.lineWidth = 4;
          c.beginPath();
          c.ellipse(X + s * q5 * u, Y, r, r * 0.2, 0, 0, 7);
          c.stroke();
        }
    },
    { h: 0.08, w: 2, art: true, ink: "fill" }
  );
  // the water: one true parabola, and the drops it sheds
  f.lay(
    (c) => {
      c.beginPath();
      for (let i = 0; i <= 200; i++) {
        const x = -q5 + (2 * q5 * i) / 200;
        c.lineTo(...at(x, 5 - x * x));
      }
      c.lineWidth = 25;
      c.stroke();
    },
    { h: 0.5, w: 12.5, mode: "over", base: 0.16, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      for (let i = 0; i < 64; i++) {
        const x = -2.05 + ran(0, 4.15),
          y = 5 - x * x - ran(0.17, 0.42) * (0.7 + 0.25 * Math.abs(x)),
          [a, b] = at(x, y),
          r = ran(3.4, 7.5);
        if (
          P.some((p) => Math.hypot(a - p[0], b - p[1]) < 74) ||
          Math.abs(y - x - 3) < 0.24 ||
          y < 0.35
        )
          continue;
        c.beginPath();
        c.ellipse(a, b, r * 0.8, r * 1.3, Math.atan(-2 * x) * -0.2, 0, 7);
        c.fill();
      }
    },
    { h: 0.2, w: 6, art: true, ink: "fill" }
  );
  // the arrow
  const L0 = at(-2.62, 0.38),
    L1 = at(2.38, 5.38),
    ar = (d) => (c) => {
      c.save();
      c.translate(...L0);
      c.rotate(-45 * RAD);
      d(c);
      c.restore();
    },
    len = 5 * u * Math.SQRT2;
  f.lay(
    ar((c) => {
      rr(c, 0, -8, len - 20, 16, 8);
      c.fill();
    }),
    { h: 0.34, w: 8, mode: "over", base: 0.42, art: true, ink: "fill" }
  );
  for (const s of [-1, 1])
    f.lay(
      ar((c) => {
        c.beginPath();
        c.moveTo(18, s * 5);
        c.lineTo(-8, s * 38);
        c.lineTo(92, s * 38);
        c.quadraticCurveTo(128, s * 26, 146, s * 5);
        c.closePath();
        c.fill();
      }),
      EDGE(0.4, 0.16, 10, { inkW: 3.4 })
    );
  f.lay(
    ar((c) => {
      for (const s of [-1, 1])
        for (let i = 0; i < 9; i++)
          stroke(c, 3, [
            [24 + i * 12, s * 11],
            [4 + i * 12, s * 34],
          ]);
    }),
    { h: 0.08, w: 1.8, mode: "cut", eng: true }
  );
  f.lay(
    ar((c) => {
      poly(c, [
        [len + 34, 0],
        [len - 50, -34],
        [len - 30, 0],
        [len - 50, 34],
      ]);
      c.fill();
    }),
    { h: 0.36, w: 20, shape: "bevel", mode: "over", base: 0.44, art: true, ink: "fill" }
  );
  f.lay(ma_dots(P, 27), { h: 0.44, w: 25, mode: "over", base: 0.5, art: true, ink: "fill" });
  ma_slab(f, P[1][0] + 162, P[1][1] + 34, 200, 92);
  ma_label(f, "(−2, 1)", P[0][0] + 126, P[0][1] + 66, 72);
  ma_label(f, "(1, 4)", P[1][0] + 162, P[1][1] + 58, 76);
  ma_label(f, "y = 5 − x^{2}", 574, 672, 76);
  ma_label(f, "y = x + 3", 574, 774, 76);
}

/* ---- Polynomial functions: a sea serpent whose back is the graph of (x + 2)(x - 1)(x - 3) ---- */
function ma_poly(f) {
  seed = 19;
  const u = 108,
    v = 36,
    X = 372,
    Y = 690,
    F = (x) => (x + 2) * (x - 1) * (x - 3),
    D = (x) => 3 * x * x - 4 * x - 5,
    at = (x) => [X + x * u, Y - v * F(x)],
    a = -2.44,
    b = 3.7;
  ma_poly.at = at;
  hills(f, [
    [
      [
        [60, 600],
        [150, 566],
        [240, 590],
        [400, 560],
        [520, 596],
        [660, 556],
        [800, 590],
        [900, 540],
        [980, 570],
      ],
      0,
      null,
    ],
  ]);
  ma_surf(
    f,
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, Y, 920, 440);
      c.fill();
    },
    (x, y) =>
      0.06 +
      0.02 * Math.sin(y / 9 + 1.6 * Math.sin(x / 90 + y / 60)) * Math.max(0, 1 - (y - Y) / 260)
  );
  // along the body: point, unit normal pointing up, half width
  const n = 260,
    S = range(n + 1).map((i) => {
      const x = a + ((b - a) * i) / n,
        [p, q] = at(x),
        m = (-v * D(x)) / u,
        l = Math.hypot(1, m);
      return { x, p, q, nx: m / l, ny: -1 / l };
    });
  let L = 0;
  S.forEach((s, i) => {
    if (i) L += Math.hypot(s.p - S[i - 1].p, s.q - S[i - 1].q);
    s.l = L;
  });
  S.forEach((s) => {
    const t = s.l / L;
    s.w =
      t < 0.62
        ? 5 + 33 * Math.sin((Math.min(1, t / 0.5) * Math.PI) / 2)
        : 38 - 13 * ((t - 0.62) / 0.38);
  });
  const at2 = (l) => {
      let i = 1;
      while (i < n && S[i].l < l) i++;
      return S[i];
    },
    body = (c, k = 1) => {
      c.beginPath();
      S.forEach((s) => c.lineTo(s.p + s.nx * s.w * k, s.q + s.ny * s.w * k));
      [...S].reverse().forEach((s) => c.lineTo(s.p - s.nx * s.w * k, s.q - s.ny * s.w * k));
      c.closePath();
    };
  // the fluke of its tail, then the fins down its back
  f.lay(
    (c) => {
      inField(c);
      const s = S[0];
      c.save();
      c.translate(s.p, s.q);
      c.rotate(Math.atan2(S[0].q - S[6].q, S[0].p - S[6].p));
      for (const k of [-1, 1]) {
        c.beginPath();
        c.moveTo(-14, 0);
        c.bezierCurveTo(20, k * 8, 34, k * 44, 86, k * 58);
        c.bezierCurveTo(74, k * 30, 62, k * 14, 40, 0);
        c.closePath();
        c.fill();
      }
      c.restore();
    },
    EDGE(0.12, 0.18, 10)
  );
  for (let l = 120; l < L - 20; l += 50) {
    const s = at2(l),
      t = at2(Math.max(0, l - 34)),
      e = at2(l + 20),
      h = 18 + s.w * 0.85;
    f.lay(
      (c) => {
        c.beginPath();
        c.moveTo(e.p + e.nx * (e.w - 7), e.q + e.ny * (e.w - 7));
        c.quadraticCurveTo(
          s.p + s.nx * (s.w + h * 0.5),
          s.q + s.ny * (s.w + h * 0.5),
          t.p + t.nx * (t.w + h),
          t.q + t.ny * (t.w + h)
        );
        c.quadraticCurveTo(
          t.p + t.nx * (t.w + 6),
          t.q + t.ny * (t.w + 6),
          t.p + t.nx * (t.w - 7),
          t.q + t.ny * (t.w - 7)
        );
        c.closePath();
        c.fill();
      },
      EDGE(0.14, 0.16, 9, { inkW: 2 })
    );
  }
  f.lay(
    (c) => {
      body(c);
      c.fill();
    },
    EDGE(0.2, 0.4, 34, { inkW: 3 })
  );
  f.lay(
    (c) => {
      body(c, 0.93);
      c.clip();
      for (let l = 24, k = 0; l < L; l += 15, k++) {
        const s = at2(l),
          g = Math.atan2(-s.nx, s.ny);
        for (let j = -2; j <= 2; j++) {
          const o = ((j + (k % 2) / 2) * s.w) / 2.1;
          if (Math.abs(o) < 9 && s.w > 20) continue;
          c.lineWidth = 2.6;
          c.beginPath();
          c.arc(s.p + s.nx * o, s.q + s.ny * o, s.w * 0.27, g - 1.25, g + 1.25);
          c.stroke();
        }
      }
    },
    { h: 0.07, w: 1.7, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      c.beginPath();
      S.forEach((s) => c.lineTo(s.p, s.q));
      c.lineWidth = 13;
      c.stroke();
    },
    { h: 0.2, w: 6.5, art: true, ink: "fill" }
  ); // the graph itself
  // its head, turned to look back along its own length
  const E = S[n],
    hd = (d) => (c) => {
      c.save();
      c.translate(E.p, E.q);
      d(c);
      c.restore();
    };
  f.lay(
    hd((c) => {
      for (const [x, y, r, l] of [
        [24, -46, 0.5, 92],
        [30, -20, 0.95, 74],
        [32, 8, 1.35, 58],
      ]) {
        c.save();
        c.translate(x - 8, y);
        c.rotate(r);
        c.beginPath();
        c.moveTo(-6, 16);
        c.quadraticCurveTo(-4, -l * 0.5, 22, -l);
        c.quadraticCurveTo(24, -l * 0.4, 18, 16);
        c.closePath();
        c.fill();
        c.restore();
      }
    }),
    EDGE(0.26, 0.2, 11)
  ); // its frill
  f.lay(
    hd((c) => {
      c.beginPath();
      c.moveTo(-26, 34);
      c.bezierCurveTo(-40, 14, -84, 16, -140, 26);
      c.bezierCurveTo(-160, 28, -164, 14, -148, 6);
      c.bezierCurveTo(-104, -8, -60, -18, -22, -14);
      c.closePath();
      c.fill();
    }),
    EDGE(0.3, 0.26, 16, { inkW: 3 })
  ); // the lower jaw
  f.lay(
    hd((c) => {
      c.beginPath();
      c.moveTo(27, 40);
      c.bezierCurveTo(44, 0, 44, -58, 4, -82);
      c.bezierCurveTo(-30, -100, -62, -84, -84, -62);
      c.bezierCurveTo(-114, -50, -158, -56, -184, -38);
      c.bezierCurveTo(-200, -26, -194, -8, -176, -6);
      c.bezierCurveTo(-134, -6, -92, -8, -58, 2);
      c.bezierCurveTo(-34, 10, -27, 24, -26, 40);
      c.closePath();
      c.fill();
    }),
    EDGE(0.34, 0.4, 34, { inkW: 3.4 })
  );
  f.lay(
    hd((c) => {
      c.beginPath();
      c.moveTo(-12, -72);
      c.bezierCurveTo(6, -116, 48, -138, 92, -132);
      c.bezierCurveTo(60, -120, 36, -96, 24, -58);
      c.closePath();
      c.fill();
    }),
    EDGE(0.5, 0.26, 12)
  );
  f.lay(
    hd((c) => {
      c.beginPath();
      c.ellipse(-52, -52, 15, 11, -0.4, 0, 7);
      c.fill();
      c.beginPath();
      c.arc(-172, -30, 5, 0, 7);
      c.fill();
    }),
    { h: 0.16, w: 7, mode: "cut", ink: "fill" }
  );
  f.lay(
    hd((c) => {
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(-84, -56);
      c.quadraticCurveTo(-58, -78, -28, -64);
      c.stroke();
    }),
    { h: 0.14, w: 3, art: true, ink: "fill" }
  );
  // the surface of the sea is the x-axis
  f.lay(
    (c) => {
      inField(c);
      stroke(c, 10, [
        [60, Y],
        [980, Y],
      ]);
    },
    { h: 0.3, w: 5, art: true, ink: "fill" }
  );
  const roots = [-2, 1, 3].map((x) => [X + x * u, Y]);
  f.lay(
    (c) => {
      inField(c);
      for (const [x] of roots)
        for (const [r, w] of [
          [62, 5],
          [94, 4],
        ]) {
          c.lineWidth = w;
          c.beginPath();
          c.ellipse(x, Y + 6, r, r * 0.17, 0, 0, Math.PI);
          c.stroke();
        }
      seed = 8;
      for (let k = 0; k < 13; k++) {
        const x = ran(560, 860),
          y = ran(870, 950),
          l = ran(40, 90);
        stroke(c, 3.4, [
          [x, y],
          [x + l, y],
        ]);
      }
    },
    { h: 0.1, w: 2.4, art: true, ink: "fill" }
  );
  f.lay(ma_dots(roots, 23), { h: 0.44, w: 22, mode: "over", base: 0.52, art: true, ink: "fill" });
  ma_label(f, "−2", roots[0][0] + 92, Y + 104, 88);
  ma_label(f, "1", roots[1][0] - 52, Y + 104, 88);
  ma_label(f, "3", roots[2][0] + 76, Y + 104, 88);
  ma_label(f, "y = (x + 2)(x − 1)(x − 3)", 556, 1040, 71);
}

/* ---- Functions and transformations: one curve, moved 3 right and 5 up, and every place it passed ---- */
function ma_trans(f) {
  const u = 98,
    h = 3,
    k = 5,
    X = 356,
    Y = 822,
    F = (x) => (x * x * x - 4 * x) / 2.6,
    a = -2.3,
    b = 2.3,
    at = (x, t = 0) => [X + (x + h * t) * u, Y - (F(x) + k * t) * u],
    cur = (c, t) => {
      c.beginPath();
      for (let i = 0; i <= 120; i++) c.lineTo(...at(a + ((b - a) * i) / 120, t));
    };
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, 60, 920, 1070);
      c.fill();
    },
    { h: 0.02, w: 4, mode: "over", base: 0, art: true }
  );
  f.lay(
    (c) => {
      inField(c);
      for (let i = -3; i <= 6; i++)
        stroke(c, 4, [
          [X + i * u, 60],
          [X + i * u, 1120],
        ]);
      for (let i = -3; i <= 7; i++)
        stroke(c, 4, [
          [60, Y - i * u],
          [980, Y - i * u],
        ]);
    },
    { h: 0.09, w: 2.2, mode: "cut", eng: true }
  );
  const n = 10;
  for (let i = 1; i < n; i++)
    f.lay(
      (c) => {
        cur(c, i / n);
        c.lineWidth = 34;
        c.stroke();
      },
      { h: 0.13, w: 16, mode: "over", base: 0.05 + 0.03 * i, art: true, ink: "edge", inkW: 1 }
    );
  const S = { mode: "over", art: true, ink: "fill" };
  f.lay(
    (c) => {
      cur(c, 0);
      c.lineWidth = 23;
      c.stroke();
    },
    { h: 0.3, w: 11.5, base: 0.26, ...S }
  );
  f.lay(
    (c) => {
      cur(c, 1);
      c.lineWidth = 27;
      c.stroke();
    },
    { h: 0.44, w: 13.5, base: 0.46, ...S }
  );
  const Q = at(b),
    T = at(b, 1),
    B = [T[0], Q[1]];
  f.lay(
    (c) => {
      stroke(c, 14, [
        [Q[0] + 34, Q[1]],
        [B[0] - 14, B[1]],
      ]);
      stroke(c, 14, [B, [T[0], T[1] + 74]]);
      arrowAt(c, B[0] - 22, B[1], 0, 1.7);
      arrowAt(c, T[0], T[1] + 66, -Math.PI / 2, 1.7);
    },
    { h: 0.36, w: 7, base: 0.12, ...S }
  );
  f.lay(ma_dots([Q, T], 24), { h: 0.4, w: 23, base: 0.58, ...S });
  f.lay(ma_dots([at(a), at(a, 1), at(0), at(0, 1)], 17), { h: 0.3, w: 17, base: 0.56, ...S });
  ma_label(f, "3", (Q[0] + B[0]) / 2 + 24, Q[1] + 100, 104);
  ma_label(f, "5", T[0] - 60, (Q[1] + T[1]) / 2 + 74, 104);
  ma_label(f, "f(x)", 296, 1040, 92);
  ma_label(f, "f(x − 3) + 5", 312, 196, 80);
}

/* ---- Ratios: a boat, and the same boat twice as long, twice as high ---- */
function ma_boat(f, X, Y, s, b) {
  const T = (d) => (c) => {
      c.save();
      c.translate(X, Y);
      c.scale(s, s);
      d(c);
      c.restore();
    },
    w = (q) => q * s,
    E = (base, h, q, k = 1.6) => ({
      h,
      w: w(q),
      mode: "over",
      base,
      art: true,
      ink: "edge",
      inkW: k * s,
    });
  f.lay(
    T((c) => {
      stroke(c, 4.4, [
        [0, -40],
        [0, -370],
      ]);
      stroke(c, 3.6, [
        [60, -40],
        [98, -47],
      ]);
      stroke(c, 3.6, [
        [0, -48],
        [-78, -44],
      ]);
      stroke(c, 3.6, [
        [0, -214],
        [-60, -274],
      ]);
    }),
    { h: 0.2, w: w(2), mode: "over", base: b + 0.1, art: true, ink: "fill" }
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(-3, -52);
      c.quadraticCurveTo(-38, -50, -76, -49);
      c.quadraticCurveTo(-78, -160, -59, -270);
      c.lineTo(-3, -212);
      c.closePath();
      c.fill();
    }),
    E(b + 0.06, 0.24, 20)
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(-3, -222);
      c.lineTo(-54, -273);
      c.quadraticCurveTo(-22, -312, -3, -346);
      c.closePath();
      c.fill();
    }),
    E(b + 0.05, 0.2, 13)
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(4, -330);
      c.quadraticCurveTo(62, -196, 95, -49);
      c.quadraticCurveTo(66, -58, 44, -62);
      c.quadraticCurveTo(36, -190, 4, -330);
      c.closePath();
      c.fill();
    }),
    E(b + 0.05, 0.2, 15)
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(4, -262);
      c.quadraticCurveTo(38, -160, 58, -50);
      c.quadraticCurveTo(32, -58, 5, -60);
      c.closePath();
      c.fill();
    }),
    E(b + 0.12, 0.2, 14)
  );
  f.lay(
    T((c) => {
      c.lineWidth = 1.7;
      for (let i = 1; i < 5; i++) {
        stroke(c, 1.7, [
          [-4, -52 - i * 34],
          [-76 + i * 2, -49 - i * 40],
        ]);
      }
      for (let i = 1; i < 4; i++)
        stroke(c, 1.7, [
          [6, -62 - i * 40],
          [54 - i * 10, -54 - i * 42],
        ]);
      for (const y of [-92, -138, -184])
        stroke(c, 1.7, [
          [84 + (y + 92) * 0.36, y],
          [58 + (y + 92) * 0.12, y - 6],
        ]);
    }),
    { h: 0.06, w: w(1), mode: "cut", eng: true }
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(-82, -40);
      c.quadraticCurveTo(0, -26, 74, -44);
      c.quadraticCurveTo(66, -8, 38, 8);
      c.lineTo(-60, 8);
      c.quadraticCurveTo(-78, -8, -82, -40);
      c.closePath();
      c.fill();
    }),
    E(b + 0.18, 0.3, 17, 2)
  );
  f.lay(
    T((c) => {
      for (const [y, l, r] of [
        [-26, -78, 66],
        [-14, -73, 58],
        [-3, -67, 49],
      ]) {
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(l, y - 2);
        c.quadraticCurveTo(0, y + 7, r, y - 4);
        c.stroke();
      }
    }),
    { h: 0.06, w: w(1), mode: "cut", eng: true }
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(1, -370);
      c.quadraticCurveTo(-16, -374, -26, -364);
      c.quadraticCurveTo(-34, -358, -44, -362);
      c.quadraticCurveTo(-30, -352, 1, -354);
      c.closePath();
      c.fill();
    }),
    { h: 0.2, w: w(4), mode: "over", base: b + 0.1, art: true, ink: "fill" }
  );
}
function ma_ratio(f) {
  const O = [102, 884],
    d = 262,
    A = [O[0] + d, O[1]],
    B = [O[0] + 2 * d, O[1]];
  hills(f, [
    [
      [
        [60, 800],
        [180, 772],
        [320, 740],
        [440, 776],
        [600, 744],
        [780, 782],
        [980, 750],
      ],
      0,
      null,
    ],
  ]);
  waves(f, 892, 980, 5, 0.08);
  f.lay(ma_rect(82, 962, 876, 130, 2), { h: 0.02, w: 4, mode: "over", base: 0.08, art: true });
  f.lay(
    (c) => {
      inField(c);
      c.setLineDash([20, 16]);
      stroke(c, 8, [O, [O[0] + 2 * d, O[1] - 740], [O[0] + 2 * d * 1.13, O[1] - 740 * 1.13]]);
      stroke(c, 8, [O, [O[0] + 2 * (d + 98) + 60, O[1] - 94 - 60 * (47 / 360)]]);
    },
    { h: 0.18, w: 4, art: true, ink: "fill" }
  ); // one point sees both boats at the same angles
  ma_boat(f, ...B, 2, 0.12);
  ma_boat(f, ...A, 1, 0.34);
  f.lay(ma_dots([O], 15), { h: 0.4, w: 15, mode: "over", base: 0.3, art: true, ink: "fill" });
  f.lay(
    (c) => {
      inField(c);
      seed = 4;
      for (const [x0, x1, y] of [
        [270, 470, 896],
        [440, 800, 900],
        [120, 250, 914],
        [820, 940, 906],
      ])
        for (let x = x0; x < x1; x += 46) {
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + 23, y - 13, x + 44, y);
          c.stroke();
        }
    },
    { h: 0.2, w: 3, art: true, ink: "fill" }
  );
  ma_dim(f, [A[0] - 82, 990], [A[0] + 98, 990], 8);
  ma_dim(f, [B[0] - 164, 990], [B[0] + 196, 990], 8);
  ma_label(f, "1", A[0] + 8, 1080, 88);
  ma_label(f, "2", B[0] + 16, 1080, 88);
}

/* ---- Unit conversion: one feather, read against inches and against centimetres. 1 in = 2.54 cm ---- */
function ma_unit(f) {
  const I = 156,
    C = I / 2.54,
    Y = 1022,
    Lx = [104, 268],
    Rx = [772, 936],
    top = Y - 5 * I; // the feather is 5 in, which is 12.7 cm
  for (const [k, [x0, x1]] of [Lx, Rx].entries()) {
    f.lay(
      (c) => {
        inField(c);
        rr(c, x0, 60, x1 - x0, 1070, 6);
        c.fill();
      },
      EDGE(0.12, 0.2, 12, { inkW: 3 })
    );
    f.lay(
      (c) => {
        inField(c);
        stroke(
          c,
          3.6,
          k
            ? [
                [x1 - 16, 60],
                [x1 - 16, 1130],
              ]
            : [
                [x0 + 16, 60],
                [x0 + 16, 1130],
              ]
        );
      },
      { h: 0.08, w: 2, mode: "cut", eng: true }
    );
    f.lay(
      (c) => {
        inField(c);
        c.lineCap = "butt";
        const e = k ? x0 : x1,
          s = k ? 1 : -1,
          n = k ? 10 : 8,
          U = k ? C : I;
        for (let i = -10; i <= 170; i++) {
          const y = Y - (i / n) * U;
          if (y < 92 || y > 1084) continue;
          const l = i % n === 0 ? 74 : i % (n / 2) === 0 ? 52 : !k && i % 2 === 0 ? 36 : 25;
          stroke(c, i % n === 0 ? 7 : i % (n / 2) === 0 ? 5 : k ? 2.6 : 4, [
            [e, y],
            [e + s * l, y],
          ]);
        }
      },
      { h: 0.12, w: 2.4, mode: "cut", ink: "fill", eng: true }
    );
    const U = k ? C : I;
    for (let i = 0; i <= 15; i++) {
      const y = Y - i * U + (k ? 17 : 24);
      if (y < 120 || y > 1080) continue;
      label(f, String(i), k ? x0 + 116 : x0 + 54, y, k ? 48 : 68, { up: true });
    }
  }
  // the feather: a quill, a vane each side, and the splits where the barbs have parted
  const mid = (t) => [520 + 30 * Math.sin(t * Math.PI) - 8, Y - t * 5 * I],
    half = (t, s) => {
      const q = Math.max(0, (t - 0.16) / 0.84);
      return (
        (s < 0 ? 100 : 128) * Math.pow(Math.sin(Math.PI * Math.pow(q, 0.72)), 0.62) * (1 - 0.12 * q)
      );
    };
  const cuts = { "-1": [0.34, 0.61, 0.8], 1: [0.27, 0.5, 0.72] };
  for (const s of [-1, 1]) {
    const E = (t) => {
      const [x, y] = mid(t),
        w = half(t, s);
      return [x + s * w, y - w * 0.42 * (1 - t * 0.9)];
    };
    f.lay(
      (c) => {
        c.beginPath();
        c.moveTo(...mid(0.16));
        for (let i = 0; i <= 100; i++) {
          const t = 0.16 + 0.84 * (i / 100),
            z = cuts[s].find((q) => Math.abs(t - q) < 0.0055);
          c.lineTo(
            ...(z
              ? [mid(z - 0.012)[0] + s * half(z, s) * 0.42, mid(z - 0.012)[1] - half(z, s) * 0.17]
              : E(t))
          );
        }
        for (let i = 100; i >= 0; i--) c.lineTo(...mid(0.16 + 0.84 * (i / 100)));
        c.closePath();
        c.fill();
      },
      { h: 0.3, w: 60, mode: "over", base: 0.1, art: true, ink: "edge", inkW: 3 }
    );
    f.lay(
      (c) => {
        for (let i = 1; i < 74; i++) {
          const t = 0.165 + 0.8 * (i / 74),
            [x, y] = mid(t),
            w = half(Math.min(1, t + 0.02), s) * 0.95;
          c.lineWidth = 2.6;
          c.beginPath();
          c.moveTo(x + s * 5, y);
          c.quadraticCurveTo(
            x + s * w * 0.5,
            y - w * 0.16,
            x + s * w,
            y - w * 0.46 * (1 - t * 0.85)
          );
          c.stroke();
        }
      },
      { h: 0.07, w: 1.6, mode: "cut", eng: true, ink: "fill" }
    );
  }
  f.lay(
    (c) => {
      seed = 6;
      for (let i = 0; i < 16; i++) {
        const t = 0.115 + ran(0, 0.06),
          [x, y] = mid(t),
          s = i % 2 ? 1 : -1;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + s * 30, y - 8, x + s * ran(36, 62), y - ran(-10, 34));
        c.stroke();
      }
    },
    { h: 0.14, w: 1.8, art: true, ink: "fill" }
  ); // down at its foot
  f.lay(
    (c) => {
      c.beginPath();
      for (let i = 0; i <= 60; i++) {
        const t = i / 60,
          [x, y] = mid(t);
        c.lineTo(x - 9 * (1 - t) - 1.5, y);
      }
      for (let i = 60; i >= 0; i--) {
        const t = i / 60,
          [x, y] = mid(t);
        c.lineTo(x + 9 * (1 - t) + 1.5, y);
      }
      c.closePath();
      c.fill();
    },
    { h: 0.34, w: 8, mode: "over", base: 0.36, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.setLineDash([18, 15]);
      for (const y of [Y, top])
        stroke(c, 8, [
          [Lx[1] + 14, y],
          [Rx[0] - 14, y],
        ]);
    },
    { h: 0.22, w: 4, art: true, ink: "fill" }
  );
  ma_slab(f, 520, 160, 440, 140);
  ma_label(f, "5 in = 12.7 cm", 520, 182, 70);
}

/* ---- Center and spread: Galton's board. 64 balls, six rows of pins, and the bell they always make ---- */
function ma_center(f) {
  const p = 106,
    X = 520,
    F = 944,
    r = 18.6,
    row = 2 * r + 0.6,
    N = [1, 6, 15, 20, 15, 6, 1],
    bx = (k) => X + (k - 3) * p,
    sd = Math.sqrt(1.5),
    U = row / 2,
    peg = (q, k) => [X + (k - q / 2) * p, 238 + q * 58];
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(X - 3.5 * p - 22, F + 24);
      c.lineTo(X - 3.5 * p - 22, 520);
      c.bezierCurveTo(140, 400, 380, 260, 418, 186);
      c.lineTo(260, 100);
      c.lineTo(780, 100);
      c.lineTo(622, 186);
      c.bezierCurveTo(660, 260, 900, 400, X + 3.5 * p + 22, 520);
      c.lineTo(X + 3.5 * p + 22, F + 24);
      c.closePath();
      c.fill();
    },
    { h: 0.08, w: 12, mode: "over", base: 0, art: true, ink: "edge", inkW: 4 }
  );
  // the hopper, and what is left in it
  f.lay((c) => {
    for (const s of [-1, 1]) {
      c.lineWidth = 17;
      stroke(c, 17, [
        [X + s * 262, 102],
        [X + s * 46, 196],
        [X + s * 46, 214],
      ]);
    }
  }, LINE(17));
  f.lay(
    (c) => {
      for (let q = 0; q < 3; q++)
        for (let k = 0; k <= q * 2 + 1; k++) {
          c.beginPath();
          c.arc(X + (k - (q * 2 + 1) / 2) * 38, 176 - q * 34, r - 1, 0, 7);
          c.fill();
        }
    },
    { h: 0.36, w: r, art: true, ink: "edge", inkW: 1.8 }
  );
  f.lay(
    (c) => {
      for (let q = 0; q < 6; q++)
        for (let k = 0; k <= q; k++) {
          const [x, y] = peg(q, k);
          c.beginPath();
          c.arc(x, y, 12.5, 0, 7);
          c.fill();
        }
    },
    { h: 0.5, w: 12.5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      for (let k = 0; k <= 7; k++)
        stroke(c, 9, [
          [X + (k - 3.5) * p, 560],
          [X + (k - 3.5) * p, F + 6],
        ]);
      stroke(c, 15, [
        [X - 3.5 * p - 14, F + 8],
        [X + 3.5 * p + 14, F + 8],
      ]);
    },
    { h: 0.24, w: 4.5, art: true, ink: "edge", inkW: 1.6 }
  );
  N.forEach((n, k) =>
    f.lay(
      (c) => {
        for (let i = 0; i < n; i++) {
          const y = F - r - ((i / 2) | 0) * row,
            x = bx(k) + (n === 1 ? 0 : (i % 2 ? 1 : -1) * (r + 1));
          c.beginPath();
          c.arc(x, y, r - 0.6, 0, 7);
          c.fill();
        }
      },
      { h: 0.5, w: r, art: true, ink: "edge", inkW: 1.7 }
    )
  );
  // one ball on its way: left or right at each pin
  const way = [1, 0, 1, 1, 0];
  let k = 0;
  const path = [[X, 216]];
  way.forEach((d, q) => {
    const [x, y] = peg(q, k);
    path.push([x + (d ? 26 : -26), y - 12]);
    k += d;
  });
  const last = peg(5, k);
  path.push([last[0], last[1] - 34]);
  f.lay(
    (c) => {
      c.setLineDash([3, 14]);
      c.lineWidth = 6;
      c.beginPath();
      path.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q)));
      c.stroke();
    },
    { h: 0.18, w: 3, art: true, ink: "fill" }
  );
  f.lay(ma_dots([[last[0], last[1] - 33]], r + 1), { h: 0.5, w: r, art: true, ink: "fill" });
  // the curve that belongs to them: same count, mean 3, spread the root of 1.5
  f.lay(
    (c) => {
      c.beginPath();
      for (let i = 0; i <= 160; i++) {
        const z = -3.45 + (6.9 * i) / 160;
        c.lineTo(
          X + z * p,
          F - (64 / (sd * Math.sqrt(PI2))) * Math.exp((-z * z) / (2 * sd * sd)) * U
        );
      }
      c.lineWidth = 15;
      c.stroke();
    },
    { h: 0.34, w: 7.5, mode: "over", base: 0.62, art: true, ink: "fill" }
  );
  ma_slab(f, X, F + 90, 7 * p + 40, 108);
  f.lay((c) => {
    stroke(c, 10, [
      [X, F + 40],
      [X, F + 78],
    ]);
  }, LINE(10));
  ma_dim(f, [X, F + 62], [X + sd * p, F + 62], 7);
  ma_dim(f, [X - sd * p, F + 62], [X, F + 62], 7);
  f.lay(
    (c) => {
      c.font = "560 54px Hanken";
      c.textAlign = "center";
      c.fillText("mean", X, 1072);
      c.fillText("spread", X + sd * p + 104, 1024);
      c.fillText("spread", X - sd * p - 104, 1024);
    },
    { h: 0.34, w: 5, ink: "fill", art: true }
  );
}

/* ---- Data representations: 25 values as columns of basalt, one block for each, and the same 25 as a box plot ---- */
function ma_datarep(f) {
  seed = 13;
  const N = [2, 4, 7, 6, 3, 2, 1],
    p = 114,
    uy = 73,
    Y = 982,
    V = (v) => 520 + (v - 4) * p,
    w = 55,
    e = 27,
    d = 15,
    up = [
      [-w, 0],
      [-e, -d],
      [e, -d],
      [w, 0],
    ],
    dn = [
      [-w, 0],
      [-e, d],
      [e, d],
      [w, 0],
    ];
  hills(f, [
    [
      [
        [60, 940],
        [240, 900],
        [420, 922],
        [640, 896],
        [820, 916],
        [980, 890],
      ],
      0,
      null,
    ],
  ]);
  N.forEach((n, k) => {
    const x0 = V(k + 1),
      T = Y - n * uy,
      J = (y) => dn.map(([a, b]) => [x0 + a, y + b]);
    ma_surf(
      f,
      (c) => {
        poly(c, [...J(T), ...J(Y).reverse()]);
        c.fill();
      },
      (x) => {
        const q = Math.abs(x - x0);
        return q < e ? 0.44 : 0.44 - ((q - e) / (w - e)) * 0.3;
      }
    );
    f.lay(
      (c) => {
        poly(c, [...J(T), ...J(Y).reverse()]);
        c.fill();
      },
      { h: 0, w: 5, art: true, ink: "edge", inkW: 2.6 }
    );
    f.lay(
      (c) => {
        poly(c, [...J(T), ...J(Y).reverse()]);
        c.clip();
        for (const s of [-1, 1])
          stroke(c, 3, [
            [x0 + s * e, T],
            [x0 + s * e, Y + 20],
          ]);
        for (let i = 1; i < n; i++) stroke(c, 6, J(Y - i * uy));
      },
      { h: 0.13, w: 3, mode: "cut", ink: "fill", eng: true }
    );
    f.lay(
      (c) => {
        poly(c, [...J(T), ...J(Y).reverse()]);
        c.clip();
        for (let i = 0; i < n * 7; i++) {
          const x = x0 + ran(-48, 48),
            y = ran(T + 14, Y - 10);
          stroke(c, 2.4, [
            [x, y],
            [x + ran(-3, 3), y + ran(8, 24)],
          ]);
        }
      },
      { h: 0.045, w: 1.5, mode: "cut" }
    );
    f.lay(
      (c) => {
        poly(
          c,
          [...up, ...[...dn].reverse()].map(([a, b]) => [x0 + a, T + b])
        );
        c.fill();
      },
      { h: 0.12, w: 7, mode: "over", base: 0.5, art: true, ink: "edge", inkW: 3 }
    );
  });
  f.lay((c) => {
    stroke(c, 13, [
      [104, Y + 22],
      [936, Y + 22],
    ]);
  }, LINE(13));
  range(7).forEach((i) => label(f, String(i + 1), V(i + 1), Y + 92, 62, { up: true }));
  // the box: least 1, quarter 2.5, middle 3, three quarters 4.5, most 7
  const b = 268,
    h = 70,
    q = [1, 2.5, 3, 4.5, 7].map(V);
  f.lay(ma_rect(q[1], b - h, q[3] - q[1], 2 * h, 6), EDGE(0.14, 0.18, 12, { inkW: 4 }));
  f.lay(
    (c) => {
      rr(c, q[1] + 10, b - h + 10, q[3] - q[1] - 20, 2 * h - 20, 4);
      c.clip();
      for (let i = -12; i < 40; i++)
        stroke(c, 3, [
          [q[1] + i * 13, b + h],
          [q[1] + i * 13 + 2 * h, b - h],
        ]);
    },
    { h: 0.06, w: 1.7, mode: "cut", eng: true }
  );
  f.lay((c) => {
    stroke(c, 13, [
      [q[0], b],
      [q[1], b],
    ]);
    stroke(c, 13, [
      [q[3], b],
      [q[4], b],
    ]);
    for (const x of [q[0], q[4]])
      stroke(c, 13, [
        [x, b - 40],
        [x, b + 40],
      ]);
  }, LINE(13));
  f.lay(
    (c) => {
      c.lineWidth = 13;
      rr(c, q[1], b - h, q[3] - q[1], 2 * h, 6);
      c.stroke();
      stroke(c, 19, [
        [q[2], b - h],
        [q[2], b + h],
      ]);
    },
    { h: 0.36, w: 7, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.setLineDash([3, 15]);
      for (const i of [0, 4])
        stroke(c, 6, [
          [q[i], b + 64],
          [q[i], Y - N[i ? 6 : 0] * uy - 30],
        ]);
    },
    { h: 0.18, w: 3, art: true, ink: "fill" }
  );
}

/* ---- Scatterplots: a flock, and the one line that lies closest to all of them ---- */
function ma_bird(f, x, y, s, q, flap, base) {
  // a gull from the side and a little below: far wing, body, near wing
  const T = (d) => (c) => {
      inField(c);
      c.save();
      c.translate(x, y);
      c.rotate(q);
      c.scale(s, s);
      d(c);
      c.restore();
    },
    up = flap;
  const wing = (k) => (c) => {
    const h = 58 * up;
    c.beginPath();
    c.moveTo(14, -3);
    c.bezierCurveTo(8 - k * 8, -h * 0.7, -6 - k * 30, -h * 1.02, -26 - k * 62, -h * 0.72 - 10);
    c.bezierCurveTo(-14 - k * 40, -h * 0.55, -16 - k * 14, -h * 0.2, -20, 2);
    c.closePath();
    c.fill();
  };
  f.lay(
    T((c) => {
      c.save();
      c.scale(-1, 1);
      c.translate(-6, 0);
      wing(0.62)(c);
      c.restore();
    }),
    { h: 0.16, w: 7 * s, mode: "over", base, art: true, ink: "fill" }
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(52, -3);
      c.quadraticCurveTo(42, -5, 38, -9);
      c.bezierCurveTo(30, -15, 18, -12, 4, -9);
      c.bezierCurveTo(-16, -7, -34, -4, -60, -5);
      c.lineTo(-52, 2);
      c.lineTo(-58, 8);
      c.bezierCurveTo(-34, 8, -10, 12, 8, 10);
      c.bezierCurveTo(26, 8, 38, 4, 52, -3);
      c.closePath();
      c.fill();
    }),
    { h: 0.24, w: 9 * s, mode: "over", base: base + 0.06, art: true, ink: "fill" }
  );
  f.lay(T(wing(1)), { h: 0.2, w: 9 * s, mode: "over", base: base + 0.14, art: true, ink: "fill" });
  f.lay(
    T((c) => {
      const h = 58 * up;
      for (let i = 0; i < 5; i++)
        stroke(c, 1.8, [
          [-14 - i * 3, -3 - h * 0.12 * i],
          [-22 - i * 13, -h * (0.24 + 0.1 * i) - 4],
        ]);
    }),
    { h: 0.09, w: 1.1 * s, mode: "cut", eng: true }
  );
}
function ma_scatter(f) {
  const u = 80,
    X = 132,
    Y = 990,
    D = [
      [1.0, 2.5],
      [1.9, 1.5],
      [2.7, 4.2],
      [3.5, 2.7],
      [4.35, 5.5],
      [5.0, 4.1],
      [5.9, 6.9],
      [6.7, 5.3],
      [7.55, 8.3],
      [8.3, 6.7],
      [9.15, 9.6],
    ],
    n = D.length,
    mx = D.reduce((s, d) => s + d[0], 0) / n,
    my = D.reduce((s, d) => s + d[1], 0) / n,
    m =
      D.reduce((s, d) => s + (d[0] - mx) * (d[1] - my), 0) /
      D.reduce((s, d) => s + (d[0] - mx) ** 2, 0),
    k = my - m * mx,
    at = (x, y) => [X + x * u, Y - y * u],
    on = (x) => at(x, m * x + k);
  ma_scatter.on = on; // least squares
  hills(f, [
    [
      [
        [60, 900],
        [170, 850],
        [260, 872],
        [390, 812],
        [500, 866],
        [640, 820],
        [760, 868],
        [880, 806],
        [980, 840],
      ],
      0,
      null,
    ],
  ]);
  f.lay(
    (c) => {
      inField(c);
      seed = 3;
      for (let i = 0; i < 9; i++) {
        const y = 928 + i * 7;
        for (let j = 0; j < 3; j++) {
          const x = ran(150, 860);
          stroke(c, 2.6, [
            [x, y],
            [x + ran(40, 130), y],
          ]);
        }
      }
    },
    { h: 0.05, w: 1.6, mode: "cut" }
  );
  f.lay(
    (c) => {
      stroke(c, 11, [
        [X, 1040],
        [X, 128],
      ]);
      stroke(c, 11, [
        [X - 38, Y],
        [920, Y],
      ]);
      arrowAt(c, X, 122, -Math.PI / 2, 1.1);
      arrowAt(c, 926, Y, 0, 1.1);
      for (let i = 1; i <= 9; i++)
        stroke(c, 6, [
          [X + i * u, Y - 13],
          [X + i * u, Y + 13],
        ]);
      for (let i = 1; i <= 10; i++)
        stroke(c, 6, [
          [X - 13, Y - i * u],
          [X + 13, Y - i * u],
        ]);
    },
    { h: 0.3, w: 5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.setLineDash([3, 14]);
      D.forEach(([x, y]) => stroke(c, 6, [at(x, y), on(x)]));
    },
    { h: 0.18, w: 3, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      stroke(c, 17, [on(0.35), on(9.75)]);
    },
    { h: 0.5, w: 8.5, art: true, ink: "fill" }
  );
  const q = -Math.atan(m) * 0.55;
  D.forEach(([x, y], i) =>
    ma_bird(
      f,
      ...at(x, y),
      0.96,
      q,
      [1.15, 0.8, 1.3, 0.95, 1.1, 1.35, 0.85, 1.2, 1, 1.3, 0.9][i],
      0.2
    )
  );
}

/* ---- Probability: all 36 ways two dice can fall, and the six that make seven ---- */
function ma_prob(f) {
  const p = 113,
    X0 = 520 - 3.5 * p,
    Y0 = 112,
    pip = {
      1: [[0, 0]],
      2: [
        [-1, -1],
        [1, 1],
      ],
      3: [
        [-1, -1],
        [0, 0],
        [1, 1],
      ],
      4: [
        [-1, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
      ],
      5: [
        [-1, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [0, 0],
      ],
      6: [
        [-1, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, 0],
        [1, 0],
      ],
    };
  for (let i = 1; i <= 6; i++)
    for (const [x, y] of [
      [X0 + i * p, Y0],
      [X0, Y0 + i * p],
    ]) {
      f.lay(ma_rect(x + 5, y + 5, p - 10, p - 10, 22), EDGE(0.16, 0.3, 24, { inkW: 3.4 }));
      f.lay(
        (c) => {
          for (const [a, b] of pip[i]) {
            c.beginPath();
            c.arc(x + p / 2 + a * 26, y + p / 2 + b * 26, 10.5, 0, 7);
            c.fill();
          }
        },
        { h: 0.18, w: 8, mode: "cut", ink: "fill", eng: true }
      );
    }
  for (let r = 1; r <= 6; r++)
    for (let c0 = 1; c0 <= 6; c0++) {
      const x = X0 + c0 * p,
        y = Y0 + r * p,
        s = r + c0,
        on = s === 7;
      f.lay(
        ma_rect(x + 4, y + 4, p - 8, p - 8, 9),
        on
          ? EDGE(0.34, 0.34, 17, { inkW: 7 })
          : { h: 0.1, w: 7, mode: "over", base: 0.03, art: true, ink: "edge", inkW: 1.1 }
      );
      if (on) label(f, "7", x + p / 2, y + p / 2 + 27, 78, { up: true });
      else
        f.lay(
          (c) => {
            c.font = "620 52px Hanken";
            c.textAlign = "center";
            c.fillText(String(s), x + p / 2, y + p / 2 + 18);
          },
          { h: 0.2, w: 4, mode: "cut", eng: true }
        );
    }
  ma_slab(f, 520, 1000, 480, 160);
  ma_label(f, "+", X0 + p / 2, Y0 + p / 2 + 24, 86);
  ma_label(f, "[6|36] = [1|6]", 520, 1030, 112);
}

/* ---- Samples and margin of error: 32 fish, one in four striped; the 8 in the net are one in four striped too ---- */
function ma_fish(f, x, y, s, q, st, base, clip) {
  const T = (d) => (c) => {
      inField(c);
      c.save();
      c.translate(x, y);
      c.rotate(q);
      c.scale(s, s);
      d(c);
      c.restore();
    },
    body = (c) => {
      c.beginPath();
      c.moveTo(56, 1);
      c.bezierCurveTo(38, -26, -4, -30, -36, -5);
      c.lineTo(-62, -24);
      c.quadraticCurveTo(-52, 0, -62, 24);
      c.lineTo(-36, 6);
      c.bezierCurveTo(-4, 30, 38, 26, 56, 1);
      c.closePath();
    };
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(20, -18);
      c.quadraticCurveTo(-2, -40, -24, -33);
      c.quadraticCurveTo(-18, -20, -20, -12);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(6, 18);
      c.quadraticCurveTo(-6, 34, -22, 32);
      c.quadraticCurveTo(-16, 20, -14, 13);
      c.closePath();
      c.fill();
    }),
    EDGE(base, 0.1, 5 * s, { inkW: 1.8 })
  );
  f.lay(
    T((c) => {
      body(c);
      c.fill();
    }),
    EDGE(base + 0.04, 0.26, 17 * s, { inkW: 2.6 })
  );
  if (st)
    f.lay(
      T((c) => {
        body(c);
        c.clip();
        for (const a of [-27, -8, 11]) {
          c.lineWidth = 10.5;
          c.beginPath();
          c.moveTo(a + 2, -32);
          c.quadraticCurveTo(a - 7, 0, a + 2, 32);
          c.stroke();
        }
      }),
      { h: 0.3, w: 5 * s, mode: "cut", ink: "fill" }
    );
  f.lay(
    T((c) => {
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(20, 0, 17, -1, 1);
      c.stroke();
    }),
    { h: 0.08, w: 1.6 * s, mode: "cut", eng: true }
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.arc(41, -5, 4.2, 0, 7);
      c.fill();
    }),
    { h: 0.12, w: 3 * s, mode: "cut", ink: "fill" }
  );
}
function ma_sample(f) {
  const X = 520,
    HY = 214,
    a = 262,
    b = 40,
    Y = 584,
    dep = 300,
    bag = (c) => {
      c.beginPath();
      c.moveTo(X - a + 6, HY);
      c.bezierCurveTo(X - a + 6, HY + dep * 0.8, X - 120, HY + dep, X, HY + dep);
      c.bezierCurveTo(X + 120, HY + dep, X + a - 6, HY + dep * 0.8, X + a - 6, HY);
      c.closePath();
    };
  ma_surf(
    f,
    (c) => {
      inField(c);
      c.beginPath();
      c.moveTo(60, 1130);
      for (let x = 60; x <= 980; x += 6) c.lineTo(x, Y + 7 * Math.sin(x / 29));
      c.lineTo(980, 1130);
      c.fill();
    },
    (x, y) => 0.05 + 0.016 * Math.sin(y / 13 + 1.8 * Math.sin(x / 120 + y / 80))
  );
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      for (let x = 60; x <= 980; x += 4) c.lineTo(x, Y + 7 * Math.sin(x / 29));
      c.lineWidth = 11;
      c.stroke();
    },
    { h: 0.26, w: 5.5, art: true, ink: "fill" }
  );
  // the sea: 24, six of them striped
  const sea = new Set([1, 7, 10, 14, 17, 22]);
  seed = 29;
  for (let r = 0; r < 4; r++)
    for (let c0 = 0; c0 < 6; c0++) {
      const i = r * 6 + c0;
      ma_fish(
        f,
        172 + c0 * 139 + (r % 2 ? 12 : -6) + ran(-6, 6),
        652 + r * 118 + ran(-8, 8),
        1.12,
        ran(-0.12, 0.12),
        sea.has(i),
        0.12
      );
    }
  // the net: 8, two of them striped
  f.lay(
    (c) => {
      bag(c);
      c.fill();
    },
    { h: 0.1, w: 60, mode: "over", base: 0.02, art: true }
  );
  [
    [368, 292, 0.25, 0],
    [512, 276, -0.12, 1],
    [650, 294, -0.3, 0],
    [410, 366, 0.18, 0],
    [560, 354, 0.1, 0],
    [664, 372, -0.42, 1],
    [482, 442, -0.08, 0],
    [606, 436, -0.25, 0],
  ].forEach(([x, y, q, s]) => ma_fish(f, x, y, 1.06, q, !!s, 0.14));
  f.lay(
    (c) => {
      bag(c);
      c.clip();
      for (let i = -10; i <= 10; i++)
        for (const s of [-1, 1]) {
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(X + i * 66, HY - 10);
          c.quadraticCurveTo(X + i * 60 + s * 70, HY + 150, X + i * 39 + s * 130, HY + dep + 10);
          c.stroke();
        }
    },
    { h: 0.12, w: 1.8, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      bag(c);
      c.lineWidth = 7;
      c.stroke();
    },
    { h: 0.2, w: 3.5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      inField(c);
      for (const s of [-1, -0.36, 0.36, 1])
        stroke(c, 6, [
          [X + s * (a - 4), HY + (Math.abs(s) < 1 ? 36 : 0)],
          [X, 92],
        ]);
      stroke(c, 12, [
        [X, 60],
        [X, 100],
      ]);
    },
    { h: 0.24, w: 3, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 19;
      c.beginPath();
      c.ellipse(X, HY, a, b, 0, 0, 7);
      c.stroke();
    },
    { h: 0.4, w: 9.5, mode: "over", base: 0.34, art: true, ink: "fill" }
  );
  f.lay(ma_dots([[X, 96]], 15), { h: 0.3, w: 15, art: true, ink: "fill" });
  ma_slab(f, 168, 412, 130, 230);
  ma_slab(f, 874, 424, 124, 146);
  ma_label(f, "[2|8]", 168, 452, 150);
  ma_label(f, "±", 874, 470, 150);
  f.lay(
    (c) => {
      for (const [x, y, r] of [
        [420, 520, 7],
        [470, 548, 6],
        [520, 532, 8],
        [566, 556, 6],
        [622, 528, 7],
        [504, 562, 5],
      ]) {
        c.beginPath();
        c.moveTo(x, y - r * 2);
        c.quadraticCurveTo(x + r * 1.5, y + r * 0.4, x, y + r);
        c.quadraticCurveTo(x - r * 1.5, y + r * 0.4, x, y - r * 2);
        c.fill();
      }
    },
    { h: 0.24, w: 5, art: true, ink: "fill" }
  );
}

/* ---- Evaluating statistical claims: a counting glass on a floor of blocks; one block goes the other way ---- */
function ma_claims(f) {
  const d3 = [90, 210, 330].map((a) => [Math.cos(a * RAD), Math.sin(a * RAD)]); // a cube seen corner on: three faces, each a plane
  const cell = (x, y, a, ox, oy) => {
    const w = Math.sqrt(3) * a,
      h = 1.5 * a;
    let b = null;
    const r0 = Math.round((y - oy) / h);
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      const q = Math.round((x - ox) / w - (r & 1) / 2),
        cxx = ox + (q + (r & 1) / 2) * w,
        cy = oy + r * h,
        m = Math.hypot(x - cxx, y - cy);
      if (!b || m < b.m) b = { m, x: x - cxx, y: y - cy, q, r, cx: cxx, cy };
    }
    return b;
  };
  const flo = (a, ox, oy, base, odd) => (x, y) => {
    const c = cell(x, y, a, ox, oy),
      k = Math.max(...d3.map((d) => c.x * d[0] + c.y * d[1])),
      k2 = Math.max(...d3.map((d) => -c.x * d[0] - c.y * d[1]));
    return base + (odd && c.q === 0 && c.r === 0 ? 0.26 * (k2 / a) - 0.02 : 0.26 * (1 - k / a));
  };
  const lines = (c, a, ox, oy, box, skip) => {
    const w = Math.sqrt(3) * a,
      h = 1.5 * a;
    for (let r = -Math.ceil((oy - box[1]) / h) - 1; r <= (box[3] - oy) / h + 1; r++)
      for (let q = -Math.ceil((ox - box[0]) / w) - 1; q <= (box[2] - ox) / w + 1; q++) {
        const x = ox + (q + (r & 1) / 2) * w,
          y = oy + r * h,
          v = range(6).map((i) => [
            x + a * Math.cos((i * 60 + 30) * RAD),
            y + a * Math.sin((i * 60 + 30) * RAD),
          ]);
        poly(c, v);
        c.stroke();
        const odd = skip && q === 0 && r === 0;
        for (const i of odd ? [1, 3, 5] : [0, 2, 4]) {
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(...v[i]);
          c.stroke();
        }
      }
  };
  const X = 520,
    Y = 588,
    a = 47,
    A = 132,
    box = [60, 60, 980, 1110];
  ma_surf(
    f,
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, 60, 920, 1070);
      c.fill();
    },
    flo(a, X, Y, 0, true)
  );
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = 3;
      lines(c, a, X, Y, box, true);
    },
    { h: 0.05, w: 1.5, mode: "cut", ink: "fill" }
  );
  // the glass: a square brass frame, its inner edge ruled, held by four screws
  const o = 372,
    i = 284,
    sq = (r, q) => (c) => {
      rr(c, X - r, Y - r, 2 * r, 2 * r, q);
    };
  f.lay(
    (c) => {
      sq(o, 34)(c);
      c.fill();
    },
    EDGE(0.42, 0.26, 18, { inkW: 5 })
  );
  f.lay(
    (c) => {
      sq(i + 6, 10)(c);
      c.fill();
    },
    { h: 0, w: 4, mode: "over", base: 0.1, art: true }
  );
  for (let y = Y - i - 8; y <= Y + i + 8; y++)
    for (let x = X - i - 8; x <= X + i + 8; x++) f.h[y * W + x] = Math.min(f.h[y * W + x], 0.4);
  ma_surf(
    f,
    (c) => {
      sq(i, 8)(c);
      c.fill();
    },
    flo(A, X, Y, 0.06, true)
  );
  f.lay(
    (c) => {
      sq(i, 8)(c);
      c.clip();
      c.lineWidth = 6;
      lines(c, A, X, Y, [X - i, Y - i, X + i, Y + i], true);
    },
    { h: 0.05, w: 3, mode: "cut", ink: "fill" }
  );
  f.lay(
    (c) => {
      poly(
        c,
        range(6).map((k) => [
          X + A * Math.cos((k * 60 + 30) * RAD),
          Y + A * Math.sin((k * 60 + 30) * RAD),
        ])
      );
      c.lineWidth = 17;
      c.stroke();
      for (const k of [1, 3, 5])
        stroke(c, 13, [
          [X, Y],
          [X + A * Math.cos((k * 60 + 30) * RAD), Y + A * Math.sin((k * 60 + 30) * RAD)],
        ]);
    },
    { h: 0.3, w: 8, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      sq(i, 8)(c);
      c.lineWidth = 9;
      c.stroke();
    },
    { h: 0.2, w: 4.5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineCap = "butt";
      for (let k = -13; k <= 13; k++) {
        const l = k % 5 === 0 ? 40 : 24,
          t = k * 20;
        for (const s of [-1, 1]) {
          stroke(c, k % 5 ? 4 : 7, [
            [X + t, Y + s * (i + 10)],
            [X + t, Y + s * (i + 10 + l)],
          ]);
          stroke(c, k % 5 ? 4 : 7, [
            [X + s * (i + 10), Y + t],
            [X + s * (i + 10 + l), Y + t],
          ]);
        }
      }
    },
    { h: 0.12, w: 2.4, mode: "cut", eng: true, ink: "fill" }
  );
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = X + sx * (o - 40),
        y = Y + sy * (o - 40);
      f.lay(ma_dots([[x, y]], 24), EDGE(0.62, 0.2, 14, { inkW: 3 }));
      f.lay(
        (c) => {
          const q = sx * sy * 0.7 + 0.2;
          stroke(c, 7, [
            [x - 17 * Math.cos(q), y - 17 * Math.sin(q)],
            [x + 17 * Math.cos(q), y + 17 * Math.sin(q)],
          ]);
        },
        { h: 0.16, w: 3, mode: "cut", ink: "fill" }
      );
    }
}

/* ---- Area and perimeter: 28 stones of wall go round, 48 squares of garden lie inside ---- */
function ma_area(f) {
  const u = 93,
    X0 = 282,
    Y0 = 252,
    w = 6,
    h = 8,
    t = 46,
    S = [X0 + w * u, Y0 + h * u];
  seed = 21;
  f.lay(ma_rect(X0 - 4, Y0 - 4, w * u + 8, h * u + 8, 4), {
    h: 0.02,
    w: 5,
    mode: "over",
    base: 0.02,
    art: true,
  });
  for (let r = 0; r < h; r++)
    for (let q = 0; q < w; q++) {
      const x = X0 + (q + 0.5) * u,
        y = Y0 + (r + 0.5) * u,
        ring = Math.min(q, r, w - 1 - q, h - 1 - r);
      f.lay(ma_rect(x - u / 2 + 3, y - u / 2 + 3, u - 6, u - 6, 7), {
        h: 0.06,
        w: 7,
        mode: "over",
        base: 0.04,
        art: true,
        ink: "edge",
        inkW: 1.5,
      });
      if (ring === 0) {
        // a clipped box bush
        f.lay(ma_dots([[x, y]], 35), EDGE(0.1, 0.4, 35, { inkW: 2.2 }));
        f.lay(
          (c) => {
            for (let i = 0; i < 34; i++) {
              const a = ran(0, 7),
                d = 31 * Math.sqrt(ran(0, 1)),
                px = x + d * Math.cos(a),
                py = y + d * Math.sin(a);
              c.lineWidth = 2.6;
              c.beginPath();
              c.arc(px, py, 4.4, a, a + 2.4);
              c.stroke();
            }
          },
          { h: 0.08, w: 1.6, mode: "cut" }
        );
      } else if (ring === 1) {
        // a cabbage, leaf inside leaf
        [
          [42, 7, 0.1],
          [31, 6, 0.18],
          [20, 5, 0.26],
        ].forEach(([d, n, b], k) => {
          for (let i = 0; i < n; i++) {
            const a = ((i + k * 0.5) / n) * PI2;
            f.lay(
              (c) => {
                c.save();
                c.translate(x, y);
                c.rotate(a);
                c.beginPath();
                c.moveTo(2, 0);
                c.bezierCurveTo(d * 0.4, -d * 0.62, d * 0.95, -d * 0.5, d, 0);
                c.bezierCurveTo(d * 0.95, d * 0.5, d * 0.4, d * 0.62, 2, 0);
                c.fill();
                c.restore();
              },
              {
                h: 0.12,
                w: d * 0.28,
                mode: "over",
                base: b,
                art: true,
                ink: k === 1 ? null : "edge",
                inkW: 1.6,
              }
            );
          }
        });
        f.lay(ma_dots([[x, y]], 9), EDGE(0.36, 0.14, 9, { inkW: 1.6 }));
      } else {
        // a rose, wide open
        for (const [n, d, r0, b, o] of [
          [8, 27, 15, 0.12, 0],
          [6, 14, 12, 0.24, 0.3],
        ])
          f.lay(
            (c) => {
              for (let i = 0; i < n; i++) {
                const a = (i / n) * PI2 + o;
                c.beginPath();
                c.arc(x + d * Math.cos(a), y + d * Math.sin(a), r0 - 1, 0, 7);
                c.fill();
              }
            },
            { h: 0.2, w: 11, mode: "over", base: b, art: true, ink: "edge", inkW: 3.4 }
          );
        f.lay(
          (c) => {
            for (let i = 0; i < 8; i++) {
              const a = ((i + 0.5) / 8) * PI2;
              stroke(c, 3, [
                [x + 24 * Math.cos(a), y + 24 * Math.sin(a)],
                [x + 42 * Math.cos(a), y + 42 * Math.sin(a)],
              ]);
            }
          },
          { h: 0.12, w: 1.8, mode: "cut" }
        );
        f.lay(ma_dots([[x, y]], 9), {
          h: 0.16,
          w: 8,
          mode: "over",
          base: 0.46,
          art: true,
          ink: "edge",
          inkW: 2,
        });
      }
    }
  // the wall: one stone to each unit, so its length can be counted
  const st = (x, y, a, b) => {
    f.lay(ma_rect(x + 1.5, y + 1.5, a - 3, b - 3, 6), {
      h: 0.26,
      w: 12,
      mode: "over",
      base: 0.36 + ran(-0.015, 0.015),
      art: true,
      ink: "edge",
      inkW: 7,
    });
  };
  for (let i = 0; i < w; i++) for (const y of [Y0 - t, S[1]]) st(X0 + i * u, y, u, t);
  for (let i = 0; i < h; i++) for (const x of [X0 - t, S[0]]) st(x, Y0 + i * u, t, u);
  f.lay(
    (c) => {
      for (let i = 0; i < 90; i++) {
        const s = i % 4,
          x =
            s < 2
              ? ran(X0, S[0] - 20)
              : s === 2
                ? ran(X0 - t + 9, X0 - 14)
                : ran(S[0] + 9, S[0] + t - 14),
          y =
            s === 0
              ? ran(Y0 - t + 9, Y0 - 9)
              : s === 1
                ? ran(S[1] + 9, S[1] + t - 9)
                : ran(Y0, S[1] - 20);
        stroke(c, 2.6, [
          [x, y],
          [x + ran(4, 13), y + ran(-6, 6)],
        ]);
      }
    },
    { h: 0.06, w: 1.6, mode: "cut" }
  );
  for (const x of [X0 - t / 2, S[0] + t / 2])
    for (const y of [Y0 - t / 2, S[1] + t / 2]) {
      f.lay(ma_dots([[x, y]], 40), EDGE(0.44, 0.24, 14, { inkW: 3 }));
      f.lay(
        (c) => {
          c.lineWidth = 5;
          c.beginPath();
          c.arc(x, y, 24, 0, 7);
          c.stroke();
        },
        { h: 0.1, w: 2.5, mode: "cut", eng: true, ink: "fill" }
      );
    }
  ma_dim(f, [X0, Y0 - t - 26], [S[0], Y0 - t - 26], 7);
  ma_dim(f, [X0 - t - 36, Y0], [X0 - t - 36, S[1]], 7);
  ma_slab(f, X0 - t - 92, Y0 + 4 * u, 78, 108);
  ma_label(f, "8", X0 - t - 92, Y0 + 4 * u + 31, 94);
  ma_slab(f, X0 + 3 * u, Y0 - t - 82, 86, 84);
  ma_label(f, "6", X0 + 3 * u - 2, Y0 - t - 53, 90);
}

/* ---- Lines and angles: two parallel rails and one that crosses both. Every angle is 62 or 118 ---- */
function ma_angles(f) {
  const T = 62,
    dy = 456,
    dx = dy / Math.tan(T * RAD),
    P = [
      [520 + dx / 2, 588 - dy / 2],
      [520 - dx / 2, 588 + dy / 2],
    ],
    dir = [Math.cos(T * RAD), -Math.sin(T * RAD)];
  for (const [x, y] of P) {
    f.lay(
      (c) => {
        c.lineWidth = 42;
        c.beginPath();
        c.arc(x, y, 230, 0, 7);
        c.stroke();
      },
      { h: 0.12, w: 7, mode: "over", base: 0, art: true }
    );
    f.lay(
      (c) => {
        c.lineCap = "butt";
        for (let d = 0; d < 360; d += 5) {
          const l = d % 30 === 0 ? 30 : d % 10 === 0 ? 21 : 12,
            a = d * RAD;
          stroke(c, d % 30 === 0 ? 6.5 : 4, [
            [x + 212 * Math.cos(a), y - 212 * Math.sin(a)],
            [x + (212 + l) * Math.cos(a), y - (212 + l) * Math.sin(a)],
          ]);
        }
      },
      { h: 0.12, w: 3, mode: "cut", eng: true, ink: "fill" }
    );
    const we = (a0, a1, r) => (c) => {
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r, -a0 * RAD, -a1 * RAD, true);
      c.closePath();
      c.fill();
    };
    for (const o of [0, 180]) {
      f.lay(we(o, o + T, 198), {
        h: 0.22,
        w: 10,
        mode: "over",
        base: 0.16,
        art: true,
        ink: "edge",
        inkW: 5,
      });
      f.lay(
        (c) => {
          for (const r of [172, 184]) {
            c.lineWidth = 5;
            c.beginPath();
            c.arc(x, y, r, -o * RAD - 0.09, -(o + T) * RAD + 0.09, true);
            c.stroke();
          }
        },
        { h: 0.12, w: 2.6, mode: "cut", ink: "fill", eng: true }
      );
      f.lay(we(o + T, o + 180, 150), {
        h: 0.1,
        w: 8,
        mode: "over",
        base: 0.04,
        art: true,
        ink: "edge",
        inkW: 2.2,
      });
    }
  }
  const bar = (a, b, base) => {
    f.lay(
      (c) => {
        inField(c);
        stroke(c, 34, [a, b]);
      },
      { h: 0.3, w: 15, mode: "over", base, art: true, ink: "fill" }
    );
    f.lay(
      (c) => {
        inField(c);
        stroke(c, 5, [a, b]);
      },
      { h: 0.1, w: 2.6, mode: "cut" }
    );
  };
  for (const [, y] of P) bar([40, y], [1000, y], 0.3);
  bar(
    [P[1][0] - dir[0] * 460, P[1][1] - dir[1] * 460],
    [P[0][0] + dir[0] * 460, P[0][1] + dir[1] * 460],
    0.42
  );
  f.lay(
    (c) => {
      for (const [x, y] of [
        [P[0][0] - 400, P[0][1]],
        [P[1][0] + 400, P[1][1]],
      ]) {
        c.lineWidth = 13;
        c.lineJoin = "miter";
        for (const o of [-14, 14]) {
          stroke(c, 13, [
            [x + o - 15, y - 38],
            [x + o + 17, y],
            [x + o - 15, y + 38],
          ]);
        }
      }
    },
    { h: 0.24, w: 6.5, mode: "over", base: 0.56, art: true, ink: "fill" }
  ); // the marks that say: parallel
  f.lay(ma_dots(P, 25), { h: 0.34, w: 22, mode: "over", base: 0.66, art: true, ink: "fill" });
  for (const [x, y] of P)
    for (const o of [0, 180]) {
      const a = (o + T / 2) * RAD,
        b = (o + T + 59) * RAD;
      ma_label(f, "62°", x + 116 * Math.cos(a) + 6, y - 116 * Math.sin(a) + 20, 64);
      ma_label(f, "118°", x + 95 * Math.cos(b) + 2, y - 95 * Math.sin(b) + 17, 52);
    }
}

/* ---- Triangles: tear off the three corners, and they always make a straight line ---- */
function ma_tri(f) {
  const a = [50, 60, 70],
    b0 = 748,
    A = [146, 640],
    B = [894, 640],
    hh = b0 / (1 / Math.tan(50 * RAD) + 1 / Math.tan(60 * RAD)),
    C = [146 + hh / Math.tan(50 * RAD), 640 - hh],
    R = 172,
    M = [520, 976];
  // a torn edge: the same ragged arc for the corner and for the gap it left
  const edge = (k) => {
      seed = 50 + k * 13;
      const n = 15;
      return range(n + 1).map((i) => [
        i / n,
        i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * ran(2, 9),
      ]);
    },
    E = [0, 1, 2].map(edge),
    from = [0, 120, 240 - 10],
    tear = (k, P, d0, g = 0) =>
      E[k].map(([t, o]) => {
        const q = (d0 + a[k] * t) * RAD,
          r = R + o + g;
        return [P[0] + r * Math.cos(q), P[1] - r * Math.sin(q)];
      });
  const V = [A, B, C],
    piece = (k, P, d0) => (c) => {
      poly(c, [P, ...tear(k, P, d0)]);
    };
  const TB = [...tear(0, A, from[0], 9), ...tear(2, C, from[2], 9), ...tear(1, B, from[1], 9)]; // round the body, corner by corner
  V.forEach((P, k) =>
    f.lay(
      (c) => {
        piece(k, P, from[k])(c);
        c.fill();
      },
      { h: 0.05, w: 6, mode: "over", base: 0.01, art: true }
    )
  );
  f.lay(
    (c) => {
      poly(c, TB);
      c.fill();
    },
    EDGE(0.08, 0.24, 16, { inkW: 9 })
  );
  f.lay(
    (c) => {
      poly(c, TB);
      c.clip();
      const m = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
      for (const s of [0.9, 0.86, 0.5]) {
        c.lineWidth = 3.6;
        poly(
          c,
          (s > 0.6 ? TB : V).map((p) => [m[0] + (p[0] - m[0]) * s, m[1] + (p[1] - m[1]) * s])
        );
        c.stroke();
      }
    },
    { h: 0.06, w: 1.8, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      c.lineCap = "butt";
      c.setLineDash([14, 13]);
      V.forEach((P, k) => {
        for (const q of [from[k], from[k] + a[k]])
          stroke(c, 7, [
            P,
            [P[0] + (R - 4) * Math.cos(q * RAD), P[1] - (R - 4) * Math.sin(q * RAD)],
          ]);
      });
    },
    { h: 0.18, w: 3.5, art: true, ink: "fill" }
  );
  // the straight edge, with half a protractor behind it
  f.lay(
    (c) => {
      c.lineWidth = 50;
      c.lineCap = "butt";
      c.beginPath();
      c.arc(M[0], M[1], 226, Math.PI, 0);
      c.stroke();
    },
    { h: 0.12, w: 7, mode: "over", base: 0, art: true }
  );
  f.lay(
    (c) => {
      c.lineCap = "butt";
      for (let d = 0; d <= 180; d += 5) {
        const l = d % 30 === 0 ? 38 : d % 10 === 0 ? 26 : 15,
          q = d * RAD;
        stroke(c, d % 30 === 0 ? 7 : 4, [
          [M[0] + 204 * Math.cos(q), M[1] - 204 * Math.sin(q)],
          [M[0] + (204 + l) * Math.cos(q), M[1] - (204 + l) * Math.sin(q)],
        ]);
      }
    },
    { h: 0.12, w: 3, mode: "cut", eng: true, ink: "fill" }
  );
  const put = [
    [0, 130],
    [1, 0],
    [2, 60],
  ];
  put.forEach(([k, d]) => {
    f.lay(
      (c) => {
        piece(k, M, d)(c);
        c.fill();
      },
      EDGE(0.26, 0.3, 17, { inkW: 8 })
    );
    const m = (d + a[k] / 2) * RAD;
    ma_label(
      f,
      a[k] + "°",
      M[0] + 112 * Math.cos(m) + 4,
      M[1] - 112 * Math.sin(m) + (k === 2 ? 16 : 22),
      62
    );
  });
  f.lay((c) => {
    stroke(c, 17, [
      [196, M[1] + 9],
      [844, M[1] + 9],
    ]);
  }, LINE(17));
  f.lay(ma_dots([[M[0], M[1] + 2]], 17), { h: 0.3, w: 17, art: true, ink: "fill" });
  V.forEach((P, k) => {
    const m = (from[k] + a[k] / 2) * RAD;
    ma_label(f, a[k] + "°", P[0] + 112 * Math.cos(m) + 4, P[1] - 112 * Math.sin(m) + 20, 54);
  });
  ma_slab(f, 520, 1044, 640, 74);
  ma_label(f, "50° + 60° + 70° = 180°", 520, 1066, 64);
}

/* ---- Right triangles: 9 squares and 16 squares, laid again as 25 ---- */
function ma_right(f) {
  const u = 84,
    C = [520 - 2 * u, 590 + 1.5 * u],
    at = (x, y) => [C[0] + x * u, C[1] - y * u];
  const tile = (O, e1, e2, i, j, kind) => {
    const g = 0.035,
      p = (a, b) => at(O[0] + e1[0] * a + e2[0] * b, O[1] + e1[1] * a + e2[1] * b),
      m = p(i + 0.5, j + 0.5);
    f.lay(
      (c) => {
        poly(c, [
          p(i + g, j + g),
          p(i + 1 - g, j + g),
          p(i + 1 - g, j + 1 - g),
          p(i + g, j + 1 - g),
        ]);
        c.fill();
      },
      kind
        ? {
            h: 0.42,
            w: 38,
            shape: "bevel",
            mode: "over",
            base: 0.08,
            art: true,
            ink: "edge",
            inkW: 3,
          }
        : EDGE(0.08, 0.16, 10, { inkW: 3 })
    ); // the nine are cut to a point, the sixteen are set with a stud
    if (!kind) {
      f.lay(
        (c) => {
          c.lineWidth = 4;
          c.beginPath();
          c.arc(...m, 26, 0, 7);
          c.stroke();
        },
        { h: 0.08, w: 2, mode: "cut", eng: true }
      );
      f.lay(ma_dots([m], 18), { h: 0.3, w: 17, art: true, ink: "fill" });
    } else
      f.lay(
        (c) => {
          stroke(c, 2.6, [p(i + 0.08, j + 0.08), p(i + 0.92, j + 0.92)]);
          stroke(c, 2.6, [p(i + 0.92, j + 0.08), p(i + 0.08, j + 0.92)]);
        },
        { h: 0.05, w: 1.5, mode: "cut", ink: "fill" }
      );
  };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) tile([-3, 0], [1, 0], [0, 1], i, j, 1);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) tile([0, -4], [1, 0], [0, 1], i, j, 0);
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++)
      tile([4, 0], [-0.8, 0.6], [0.6, 0.8], i, j, i > 0 && i < 4 && j > 0 && j < 4 ? 1 : 0);
  const V = [at(0, 0), at(4, 0), at(0, 3)];
  f.lay(
    (c) => {
      poly(c, V);
      c.fill();
    },
    EDGE(0.3, 0.12, 12)
  );
  f.lay(
    (c) => {
      c.lineWidth = 19;
      poly(c, V);
      c.stroke();
    },
    { h: 0.4, w: 9.5, mode: "over", base: 0.34, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      stroke(c, 9, [at(0.5, 0.06), at(0.5, 0.5), at(0.06, 0.5)]);
    },
    { h: 0.2, w: 4.5, art: true, ink: "fill" }
  );
  ma_label(f, "3", C[0] + 34, C[1] - 1.45 * u, 74);
  ma_label(f, "4", C[0] + 1.75 * u, C[1] - 24, 74);
  ma_label(f, "5", C[0] + 1.4 * u, C[1] - 1.2 * u, 68);
}

/* ---- Circle equations: a ring on water, every point of it 3 from (4, 5) ---- */
function ma_circeq(f) {
  const u = 100,
    X = 152,
    Y = 912,
    at = (x, y) => [X + x * u, Y - y * u],
    M = at(4, 5),
    R = 3 * u;
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, 60, 920, 1070);
      c.fill();
    },
    { h: 0.02, w: 4, mode: "over", base: 0, art: true }
  );
  f.lay(
    (c) => {
      inField(c);
      for (let i = -1; i <= 8; i++)
        stroke(c, 3.6, [
          [X + i * u, 60],
          [X + i * u, Y],
        ]);
      for (let i = 1; i <= 9; i++)
        stroke(c, 3.6, [
          [60, Y - i * u],
          [980, Y - i * u],
        ]);
    },
    { h: 0.07, w: 2, mode: "cut", eng: true }
  );
  ma_surf(
    f,
    (c) => {
      c.beginPath();
      c.arc(...M, R, 0, 7);
      c.fill();
    },
    (x, y) => {
      const d = Math.hypot(x - M[0], y - M[1]);
      return 0.08 + 0.085 * Math.cos((2 * Math.PI * d) / 50) * (1 - d / 520);
    }
  );
  ma_surf(
    f,
    (c) => {
      inField(c);
      c.beginPath();
      c.arc(...M, 520, 0, 7);
      c.arc(...M, R, 7, 0, true);
      c.fill("evenodd");
    },
    (x, y) => {
      const d = Math.hypot(x - M[0], y - M[1]);
      return y > Y - 8 || x < X + 8
        ? 0
        : 0.045 * (1 + Math.cos((2 * Math.PI * d) / 50)) * Math.max(0, 1 - (d - R) / 220);
    },
    { add: true, art: false }
  );
  f.lay(
    (c) => {
      for (const [r, w] of [
        [50, 4],
        [100, 4],
        [150, 3.6],
        [200, 3.6],
        [250, 3.2],
      ]) {
        c.lineWidth = w;
        c.beginPath();
        c.arc(...M, r, 0, 7);
        c.stroke();
      }
    },
    { h: 0.03, w: 2, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      stroke(c, 11, [
        [X, Y + 14],
        [X, 116],
      ]);
      stroke(c, 11, [
        [X - 38, Y],
        [916, Y],
      ]);
      arrowAt(c, X, 112, -Math.PI / 2, 1.1);
      arrowAt(c, 922, Y, 0, 1.1);
      for (let i = 1; i <= 7; i++)
        stroke(c, 6, [
          [X + i * u, Y - 13],
          [X + i * u, Y + 13],
        ]);
      for (let i = 1; i <= 7; i++)
        stroke(c, 6, [
          [X - 13, Y - i * u],
          [X + 13, Y - i * u],
        ]);
    },
    { h: 0.3, w: 5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.setLineDash([14, 14]);
      stroke(c, 7, [M, [M[0], Y - 16]]);
      stroke(c, 7, [M, [X + 16, M[1]]]);
    },
    { h: 0.2, w: 3.5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 25;
      c.beginPath();
      c.arc(...M, R, 0, 7);
      c.stroke();
    },
    { h: 0.5, w: 12.5, art: true, ink: "fill" }
  );
  const q = 38 * RAD,
    E = [M[0] + R * Math.cos(q), M[1] - R * Math.sin(q)];
  f.lay(
    (c) => {
      stroke(c, 15, [M, E]);
    },
    { h: 0.36, w: 7.5, mode: "over", base: 0.26, art: true, ink: "fill" }
  );
  f.lay(ma_dots([M, E], 23), ma_NODE);
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, Y + 20, 920, 200);
      c.fill();
    },
    { h: 0.05, w: 6, mode: "over", base: 0.02, art: true }
  );
  ma_slab(f, X - 38, M[1], 48, 76, 10);
  const plate = (x, y, w, h) =>
    f.lay(ma_rect(x - w / 2, y - h / 2, w, h, 16), {
      h: 0.06,
      w: 8,
      mode: "over",
      base: 0.2,
      art: true,
    });
  plate(M[0] + 118, M[1] + 66, 178, 84);
  ma_label(f, "(4, 5)", M[0] + 118, M[1] + 90, 74);
  const m = [M[0] + 150 * Math.cos(q) - 34, M[1] - 150 * Math.sin(q) - 44];
  plate(...m, 66, 82);
  ma_label(f, "3", m[0], m[1] + 27, 80);
  ma_label(f, "4", M[0], Y + 76, 62);
  ma_label(f, "5", X - 40, M[1] + 19, 58);
  ma_label(f, "(x − 4)^{2} + (y − 5)^{2} = 9", 520, 1068, 78);
}

/* ---- Radians: lay the radius along the rim once: that turn is 1. Six times, and a little over, goes round ---- */
function ma_rad(f) {
  const X = 520,
    Y = 500,
    R = 330,
    rim = 54,
    at = (q, r) => [X + r * Math.cos(q), Y - r * Math.sin(q)];
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, R + 94, 0, 7);
      c.arc(X, Y, R - 4, 7, 0, true);
      c.fill("evenodd");
    },
    { h: 0.08, w: 8, mode: "over", base: 0, art: true }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(X, Y);
      c.arc(X, Y, R - rim, 0, -1, true);
      c.closePath();
      c.fill();
    },
    { h: 0.12, w: 9, mode: "over", base: 0.06, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(X, Y);
      c.arc(X, Y, R - rim, 0, -1, true);
      c.closePath();
      c.clip();
      for (let r = 96; r < R - rim; r += 13) {
        if (r > 130 && r < 252) continue;
        c.lineWidth = 3.4;
        c.beginPath();
        c.arc(X, Y, r, 0, -1, true);
        c.stroke();
      }
    },
    { h: 0.06, w: 2, mode: "cut", eng: true }
  );
  // the spokes stand 1 radian apart, so the last gap is only 0.283
  for (let k = 0; k <= 6; k++)
    f.lay(
      (c) => {
        c.save();
        c.translate(X, Y);
        c.rotate(-k);
        c.beginPath();
        const pr = [
          [60, 17],
          [92, 15],
          [100, 21],
          [112, 21],
          [120, 13],
          [190, 17],
          [236, 12],
          [244, 19],
          [256, 19],
          [264, 13],
          [R - rim + 6, 15],
        ];
        pr.forEach(([x, w]) => c.lineTo(x, -w));
        [...pr].reverse().forEach(([x, w]) => c.lineTo(x, w));
        c.closePath();
        c.fill();
        c.restore();
      },
      EDGE(0.16, 0.3, 15, { inkW: 2.4 })
    );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, R, 0, 7);
      c.arc(X, Y, R - rim, 7, 0, true);
      c.fill("evenodd");
    },
    EDGE(0.2, 0.26, 17, { inkW: 3.4 })
  );
  f.lay(
    (c) => {
      for (const r of [R - 15, R - rim + 15]) {
        c.lineWidth = 3.4;
        c.beginPath();
        c.arc(X, Y, r, 0, 7);
        c.stroke();
      }
    },
    { h: 0.08, w: 2, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      c.lineCap = "butt";
      for (let k = 0; k <= 62; k++) {
        const q = k / 10;
        stroke(c, k % 10 ? 4 : 8, [at(q, R - (k % 10 ? 26 : rim)), at(q, R)]);
      }
    },
    { h: 0.12, w: 2.6, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(ma_dots([[X, Y]], 76), EDGE(0.4, 0.26, 26, { inkW: 3 }));
  f.lay(
    (c) => {
      c.lineWidth = 5;
      for (const r of [56, 40]) {
        c.beginPath();
        c.arc(X, Y, r, 0, 7);
        c.stroke();
      }
    },
    { h: 0.1, w: 2.6, mode: "cut", eng: true }
  );
  // the radius, and the same length bent round the rim
  f.lay(
    (c) => {
      stroke(c, 25, [
        [X, Y],
        [X + R - 12, Y],
      ]);
    },
    { h: 0.4, w: 12.5, mode: "over", base: 0.5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 25;
      c.beginPath();
      c.arc(X, Y, R - 1, 0, -1, true);
      c.stroke();
    },
    { h: 0.4, w: 12.5, mode: "over", base: 0.5, art: true, ink: "fill" }
  );
  f.lay(ma_dots([[X, Y], at(0, R - 1), at(1, R - 1)], 21), {
    h: 0.36,
    w: 21,
    mode: "over",
    base: 0.66,
    art: true,
    ink: "fill",
  });
  ma_label(f, "r", X + 214, Y - 26, 80);
  {
    const [x, y] = at(0.5, R + 50);
    ma_label(f, "r", x + 4, y + 16, 88);
  }
  ma_label(f, "1", X + 150, Y - 92, 104);
  for (let k = 1; k <= 6; k++) {
    const [x, y] = at(k, R + 48);
    ma_label(f, String(k), x, y + 20, 60);
  }
  ma_slab(f, 520, 1008, 560, 132);
  ma_label(f, "2π = 6.283…", 520, 1040, 104);
}
Object.assign(SKILLS, {
  ma_factor: {
    name: "Factoring and expanding expressions",
    domain: "Advanced Math",
    art: ma_factor,
    c: [412, 428],
    start: [224, 240],
  },
  ma_ratexp: {
    name: "Operations with rational expressions",
    domain: "Advanced Math",
    art: ma_ratexp,
    c: [336, 569],
    start: [94, 569],
  },
  ma_radical: {
    name: "Radicals and rational exponents",
    domain: "Advanced Math",
    art: ma_radical,
    c: [520, 520],
    start: [520, 520],
  },
  ma_solvequad: {
    name: "Solving quadratic equations",
    domain: "Advanced Math",
    art: ma_solvequad,
    c: [520, 226],
    start: [245, 704],
  },
  ma_radeq: {
    name: "Radical and rational equations",
    domain: "Advanced Math",
    art: ma_radeq,
    c: [520, 580],
    start: [520, 200],
  },
  ma_linquad: {
    name: "Linear and quadratic systems",
    domain: "Advanced Math",
    art: ma_linquad,
    c: [672, 336],
    start: [180, 944],
  },
  ma_poly: {
    name: "Polynomial functions and graphs",
    domain: "Advanced Math",
    art: ma_poly,
    c: [287, 394],
    start: [109, 990],
  },
  ma_trans: {
    name: "Functions and transformations",
    domain: "Advanced Math",
    art: ma_trans,
    c: [650, 332],
    start: [131, 936],
  },
  ma_ratio: {
    name: "Ratios, rates, and proportions",
    domain: "Problem-Solving and Data Analysis",
    art: ma_ratio,
    c: [102, 884],
    start: [102, 884],
  },
  ma_unit: {
    name: "Unit conversion",
    domain: "Problem-Solving and Data Analysis",
    art: ma_unit,
    c: [520, 632],
    start: [512, 1022],
  },
  ma_center: {
    name: "Center and spread of data",
    domain: "Problem-Solving and Data Analysis",
    art: ma_center,
    c: [520, 540],
    start: [154, 936],
  },
  ma_datarep: {
    name: "Data representations",
    domain: "Problem-Solving and Data Analysis",
    art: ma_datarep,
    c: [406, 268],
    start: [178, 268],
  },
  ma_scatter: {
    name: "Scatterplots",
    domain: "Problem-Solving and Data Analysis",
    art: ma_scatter,
    c: [540, 560],
    start: [160, 900],
  },
  ma_prob: {
    name: "Probability",
    domain: "Problem-Solving and Data Analysis",
    art: ma_prob,
    c: [576, 564],
    start: [294, 846],
  },
  ma_sample: {
    name: "Samples and margin of error",
    domain: "Problem-Solving and Data Analysis",
    art: ma_sample,
    c: [520, 214],
    start: [520, 96],
  },
  ma_claims: {
    name: "Evaluating statistical claims",
    domain: "Problem-Solving and Data Analysis",
    art: ma_claims,
    c: [520, 588],
    start: [520, 588],
  },
  ma_area: {
    name: "Area and perimeter",
    domain: "Geometry and Trigonometry",
    art: ma_area,
    c: [561, 624],
    start: [259, 229],
  },
  ma_angles: {
    name: "Lines and angles",
    domain: "Geometry and Trigonometry",
    art: ma_angles,
    c: [520, 588],
    start: [399, 816],
  },
  ma_tri: {
    name: "Triangles",
    domain: "Geometry and Trigonometry",
    art: ma_tri,
    c: [520, 976],
    start: [196, 985],
  },
  ma_right: {
    name: "Right triangles",
    domain: "Geometry and Trigonometry",
    art: ma_right,
    c: [440, 640],
    start: [352, 716],
  },
  ma_circeq: {
    name: "Circle equations",
    domain: "Geometry and Trigonometry",
    art: ma_circeq,
    c: [552, 412],
    start: [852, 412],
  },
  ma_rad: {
    name: "Radians",
    domain: "Geometry and Trigonometry",
    art: ma_rad,
    c: [520, 500],
    start: [520, 500],
  },
});
