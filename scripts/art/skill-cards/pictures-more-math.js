// The rest of the math cards of December 25, 2026. Every picture is built from its own numbers, and the numbers are true.

/* ---- Rearranging formulas: d = rt in a sliding puzzle. The t has slid out, and stands alone: t = d/r ---- */
function mo_puzzle(f) {
  const u = 190,
    X = 140,
    Y = 207;
  const box =
    (q, r, w, h, m = 7) =>
    (c) => {
      rr(c, X + q * u + m, Y + r * u + m, w * u - 2 * m, h * u - 2 * m, 20 - m * 0.3);
    };
  const mid = (q, r, w, h) => [X + (q + w / 2) * u, Y + (r + h / 2) * u];
  rw_on(f, 0.1, 0.34, 26, (c) => (rr(c, X - 42, Y - 42, 844, 844, 40), c.fill()));
  rw_cut(f, 0.07, 5, (c) => (rr(c, X - 24, Y - 24, 808, 808, 26), c.stroke()));
  // the tray it slides in, and its tracks
  f.lay((c) => (rr(c, X - 4, Y - 4, 768, 768, 16), c.fill()), {
    h: 0.02,
    w: 4,
    mode: "over",
    base: 0.05,
    art: true,
    ink: "edge",
  });
  rw_cut(f, 0.045, 3, (c) => {
    for (let i = 0; i < 25; i++)
      stroke(c, 3, [
        [X + 6, Y + u + 12 + i * 7],
        [X + 754, Y + u + 12 + i * 7],
      ]);
  });
  for (const [x, y] of [
    [X - 23, Y - 23],
    [X + 783, Y - 23],
    [X - 23, Y + 783],
    [X + 783, Y + 783],
  ]) {
    f.lay(ma_dots([[x, y]], 12), EDGE(0.42, 0.14, 10));
    f.lay(
      (c) =>
        stroke(c, 4, [
          [x - 6, y - 6],
          [x + 6, y + 6],
        ]),
      { h: 0.08, w: 2, mode: "cut" }
    );
  }
  const tile = (q, r, w, h, base, up) => {
    f.lay((c) => (box(q, r, w, h)(c), c.fill()), EDGE(base, up, 22, { inkW: 4 }));
    f.lay((c) => (box(q, r, w, h, 24)(c), (c.lineWidth = 4), c.stroke()), {
      h: 0.07,
      w: 2,
      mode: "cut",
    });
  };
  // the formula as it was
  tile(0, 0, 1, 1, 0.12, 0.26);
  tile(1, 0, 1, 1, 0.12, 0.26);
  tile(2, 0, 1, 1, 0.12, 0.26);
  const at = (q, r, w, h, dy) => [mid(q, r, w, h)[0], mid(q, r, w, h)[1] + dy];
  ma_label(f, "d", ...at(0, 0, 1, 1, 42), 138);
  ma_label(f, "=", ...at(1, 0, 1, 1, 34), 120);
  ma_label(f, "r", ...at(2, 0, 1, 1, 32), 138);
  // the place it left
  f.lay((c) => (c.setLineDash([17, 14]), box(3, 0, 1, 1, 18)(c), (c.lineWidth = 6), c.stroke()), {
    h: 0.14,
    w: 3,
    art: true,
    ink: "fill",
  });
  f.lay(
    (c) => {
      c.setLineDash([9, 8]);
      c.font = "400 138px Stix";
      c.lineWidth = 4;
      c.textAlign = "center";
      c.strokeText("t", ...at(3, 0, 1, 1, 38));
    },
    { h: 0.14, w: 2, art: true, ink: "fill" }
  );
  // the way it went
  const [ax, ay] = mid(3, 1, 1, 1),
    bx = mid(0, 1, 1, 1)[0];
  f.lay(
    (c) => {
      c.lineWidth = 13;
      c.beginPath();
      c.moveTo(ax, ay - 74);
      c.lineTo(ax, ay - 34);
      c.quadraticCurveTo(ax, ay, ax - 34, ay);
      c.lineTo(bx + 34, ay);
      c.quadraticCurveTo(bx, ay, bx, ay + 34);
      c.lineTo(bx, ay + 48);
      c.stroke();
      arrowAt(c, bx, ay + 66, Math.PI / 2, 1.5);
    },
    { h: 0.3, w: 6.5, mode: "over", base: 0.08, art: true, ink: "fill" }
  );
  // the formula as it is
  tile(1, 2, 1, 2, 0.12, 0.26);
  tile(2, 2, 2, 2, 0.12, 0.26);
  tile(0, 2, 1, 2, 0.26, 0.42);
  ma_label(f, "t", ...at(0, 2, 1, 2, 64), 236);
  ma_label(f, "=", ...at(1, 2, 1, 2, 44), 150);
  const [fx, fy] = mid(2, 2, 2, 2);
  ma_label(f, "d", fx, fy - 40, 172);
  ma_label(f, "r", fx, fy + 122, 172);
  f.lay(
    (c) =>
      stroke(c, 12, [
        [fx - 84, fy],
        [fx + 84, fy],
      ]),
    { h: 0.34, w: 6, art: true, ink: "fill" }
  );
}

/** a leaf from its stalk to its tip, bent by `bend`, `wide` across: a cut midrib, veins, a toothed edge */
function mo_leaf(f, a, b, wide, bend, base) {
  const m = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend],
    L = mo_line(60, (t) => rw_q(a, m, b, t)),
    half = (u) => wide * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.9) * 0.5,
    edge = (s) => rw_side(L, (u, i) => s * half(u) * (1 + (i % 4 === 0 ? 0.05 : -0.02)));
  for (const s of [1, -1]) {
    const ps = [...L, ...edge(s).reverse()];
    rw_on(f, base, 0.2, wide * 0.3, (c) => (poly(c, ps), c.fill()), { inkW: 3 });
    rw_cut(f, 0.07, 3, (c) => {
      for (let k = 5; k < 52; k += 6) {
        const p = L[k],
          q = edge(s)[Math.min(60, k + 9)];
        c.beginPath();
        c.moveTo(...p);
        c.quadraticCurveTo(
          (p[0] * 2 + q[0]) / 3 + (L[k + 4][0] - p[0]) * 0.4,
          (p[1] * 2 + q[1]) / 3 + (L[k + 4][1] - p[1]) * 0.4,
          p[0] + (q[0] - p[0]) * 0.86,
          p[1] + (q[1] - p[1]) * 0.86
        );
        c.stroke();
      }
    });
  }
  rw_ln(f, base + 0.14, 6, (c) => (poly(c, L, false), c.stroke()), { h: 0.12 });
}

/* ---- Writing linear equations: a spider's thread between two leaves. Two points make the line: y = x/2 + 1 ---- */
function mo_thread(f) {
  const u = 140,
    X0 = 226,
    Y0 = 812,
    P = (x, y) => [X0 + x * u, Y0 - y * u],
    A = P(0, 1),
    B = P(4, 3),
    L = (x) => P(x, x / 2 + 1);
  rw_cut(f, 0.05, 3.4, (c) => {
    for (let i = -1; i < 6; i++)
      stroke(c, 3.4, [
        [X0 + i * u, 60],
        [X0 + i * u, 1120],
      ]);
    for (let i = -2; i < 6; i++)
      stroke(c, 3.4, [
        [60, Y0 - i * u],
        [980, Y0 - i * u],
      ]);
  });
  // the axes
  rw_ln(
    f,
    0.06,
    8,
    (c) => {
      stroke(c, 8, [
        [82, Y0],
        [914, Y0],
      ]);
      stroke(c, 8, [
        [X0, 1000],
        [X0, 140],
      ]);
      arrowAt(c, 922, Y0, 0, 1);
      arrowAt(c, X0, 132, -Math.PI / 2, 1);
      for (let i = 1; i < 5; i++)
        stroke(c, 6, [
          [X0 + i * u, Y0 - 13],
          [X0 + i * u, Y0 + 13],
        ]);
      for (let i = 1; i < 5; i++)
        stroke(c, 6, [
          [X0 - 13, Y0 - i * u],
          [X0 + 13, Y0 - i * u],
        ]);
    },
    { h: 0.16 }
  );
  // a twig in each corner, and its leaves: the tip of one leaf on each point
  const twig = (ps, w) =>
    rw_on(
      f,
      0.16,
      0.24,
      w * 0.5,
      (c) => (
        poly(
          c,
          ga_ribbon(rw_spline(ps), (q) => w * (1 - 0.6 * q))
        ),
        c.fill()
      )
    );
  twig(
    [
      [60, 1060],
      [120, 960],
      [140, 880],
      [130, 790],
    ],
    30
  );
  mo_leaf(f, [134, 930], [250, 1090], 88, 0.14, 0.1);
  mo_leaf(f, [120, 960], [70, 700], 96, -0.1, 0.12);
  mo_leaf(f, [134, 870], A, 100, -0.16, 0.22);
  twig(
    [
      [980, 110],
      [936, 190],
      [926, 260],
      [934, 330],
    ],
    30
  );
  mo_leaf(f, [946, 160], [724, 128], 104, 0.16, 0.1);
  mo_leaf(f, [928, 280], [936, 540], 96, 0.12, 0.12);
  mo_leaf(f, [928, 216], B, 108, -0.18, 0.22);
  // the line goes on past both
  f.lay(
    (c) => {
      inField(c);
      c.setLineDash([12, 15]);
      stroke(c, 6, [L(-1.1), A]);
      stroke(c, 6, [B, L(5.4)]);
    },
    { h: 0.16, w: 3, mode: "over", base: 0.44, art: true, ink: "fill" }
  );
  rw_ln(f, 0.42, 9, (c) => stroke(c, 9, [A, B]), { h: 0.24 });
  // dew
  seed = 17;
  for (const [x, r] of [
    [0.5, 9],
    [0.86, 14],
    [1.24, 8],
    [1.6, 12],
    [2.86, 13],
    [3.2, 8],
    [3.52, 12],
  ]) {
    const [a, b] = L(x);
    f.lay(
      (c) => (
        c.beginPath(),
        c.moveTo(a, b - 2),
        c.bezierCurveTo(a + r * 0.5, b + r * 0.6, a + r, b + r, a + r, b + r * 1.7),
        c.arc(a, b + r * 1.7, r, 0, Math.PI),
        c.bezierCurveTo(a - r, b + r, a - r * 0.5, b + r * 0.6, a, b - 2),
        c.fill()
      ),
      EDGE(0.4, 0.34, r, { inkW: 2.4 })
    );
  }
  // the spider, on its way along the line: seen from above, four legs to a side
  const [sx, sy] = L(2.2),
    g = Math.atan2(B[1] - A[1], B[0] - A[0]),
    on = (d) => (c) => rw_in(c, sx, sy, g, 1.12, d);
  const legs = [
    [18, 58, 62, 112, 46],
    [10, 26, 78, 62, 108],
    [0, -14, 80, -34, 116],
    [-6, -48, 66, -102, 78],
  ];
  rw_ln(
    f,
    0.5,
    8,
    on((c) => {
      for (const s of [1, -1])
        for (const [x, kx, ky, ex, ey] of legs) {
          c.beginPath();
          c.moveTo(x, s * 8);
          c.quadraticCurveTo(kx * 0.7, s * ky * 0.95, kx, s * ky);
          c.quadraticCurveTo((kx + ex) / 2 + 4, s * (ky + ey) * 0.52, ex, s * ey);
          c.stroke();
        }
    }),
    { h: 0.22 }
  );
  rw_on(
    f,
    0.52,
    0.46,
    34,
    on((c) => (c.beginPath(), c.ellipse(-46, 0, 46, 34, 0, 0, 7), c.fill())),
    { inkW: 4 }
  );
  rw_on(
    f,
    0.56,
    0.36,
    20,
    on((c) => (c.beginPath(), c.ellipse(14, 0, 25, 21, 0, 0, 7), c.fill())),
    { inkW: 4 }
  );
  rw_cut(
    f,
    0.1,
    5,
    on((c) => {
      for (const k of [0, 1, 2]) {
        c.beginPath();
        c.moveTo(-72 + k * 18, -17 - k * 3);
        c.quadraticCurveTo(-60 + k * 18, 0, -72 + k * 18, 17 + k * 3);
        c.stroke();
      }
    })
  );
  f.lay(ma_dots([A, B], 23), { ...ma_NODE, mode: "over", base: 0.56 });
  ma_label(f, "(0, 1)", 350, 744, 84);
  ma_label(f, "(4, 3)", 664, 344, 84);
  ma_label(f, "y = [1|2]x + 1", 640, 992, 122);
}

/* ---- Inequality word problems: the bar at a ride. At least 48: the mark itself counts, and all above it ---- */
function mo_ride(f) {
  const y = (v) => 656 - (v - 48) * 20,
    BX = 128,
    BW = 172;
  // the wheel behind
  const cx0 = 650,
    cy0 = 372,
    R = 226,
    n = 12,
    cab = (i) => [
      cx0 + R * Math.sin((i / n) * PI2 + 0.13),
      cy0 - R * Math.cos((i / n) * PI2 + 0.13),
    ];
  hills(f, [
    [
      [
        [60, 800],
        [190, 742],
        [330, 792],
        [470, 752],
        [640, 800],
        [800, 744],
        [980, 790],
      ],
      0,
      null,
    ],
  ]);
  for (const s of [-1, 1])
    rw_on(
      f,
      0.08,
      0.2,
      12,
      (c) => (
        poly(c, [
          [cx0 + s * 8 - 10, cy0],
          [cx0 + s * 8 + 10, cy0],
          [cx0 + s * 172 + 14, 1010],
          [cx0 + s * 172 - 14, 1010],
        ]),
        c.fill()
      )
    );
  for (const [r, w] of [
    [R, 13],
    [R - 44, 8],
    [R * 0.42, 7],
  ])
    rw_ln(f, 0.12, w, (c) => (c.beginPath(), c.arc(cx0, cy0, r, 0, 7), c.stroke()));
  rw_ln(
    f,
    0.12,
    6,
    (c) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI2 + 0.13,
          b = a + PI2 / n,
          p = (r, q) => [cx0 + r * Math.sin(q), cy0 - r * Math.cos(q)];
        stroke(c, 6, [[cx0, cy0], p(R, a)]);
        stroke(c, 4, [p(R - 44, a), p(R, (a + b) / 2), p(R - 44, b)]);
      }
    },
    { h: 0.2 }
  );
  rw_on(f, 0.24, 0.3, 26, (c) => rw_dot(c, cx0, cy0, 30));
  rw_cut(f, 0.12, 5, (c) => (c.beginPath(), c.arc(cx0, cy0, 15, 0, 7), c.stroke()));
  range(n).forEach((i) => {
    const [a, b] = cab(i);
    rw_on(
      f,
      0.3,
      0.24,
      14,
      (c) => (
        c.beginPath(),
        c.moveTo(a - 27, b + 14),
        c.lineTo(a + 27, b + 14),
        c.quadraticCurveTo(a + 26, b + 48, a, b + 48),
        c.quadraticCurveTo(a - 26, b + 48, a - 27, b + 14),
        c.fill()
      )
    );
    rw_ln(
      f,
      0.3,
      4,
      (c) => {
        stroke(c, 4, [
          [a - 21, b + 14],
          [a - 17, b - 6],
        ]);
        stroke(c, 4, [
          [a + 21, b + 14],
          [a + 17, b - 6],
        ]);
      },
      { h: 0.14 }
    );
    rw_on(
      f,
      0.34,
      0.2,
      10,
      (c) => (
        c.beginPath(),
        c.moveTo(a - 30, b - 4),
        c.quadraticCurveTo(a, b - 36, a + 30, b - 4),
        c.closePath(),
        c.fill()
      )
    );
    rw_cut(
      f,
      0.07,
      3.4,
      (c) => (
        stroke(c, 3.4, [
          [a - 9, b - 5],
          [a - 3, b - 19],
        ]),
        stroke(c, 3.4, [
          [a + 9, b - 5],
          [a + 3, b - 19],
        ]),
        stroke(c, 3.4, [
          [a - 23, b + 25],
          [a + 23, b + 25],
        ])
      )
    );
  });
  // the ground, and a low fence
  rw_on(f, 0.1, 0.1, 12, (c) => (c.beginPath(), c.rect(60, 1006, 920, 130), c.fill()));
  rw_cut(f, 0.05, 3.4, (c) => {
    for (let k = 0; k < 4; k++)
      stroke(c, 3.4, [
        [60, 1030 + k * 18],
        [980, 1030 + k * 18],
      ]);
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 9; i++)
        stroke(c, 3.4, [
          [90 + i * 116 + (k % 2) * 58, 1012 + k * 18],
          [90 + i * 116 + (k % 2) * 58, 1030 + k * 18],
        ]);
  });
  // the board with its scale: 36 to 72
  rw_on(f, 0.3, 0.3, 20, (c) => (rr(c, BX, 122, BW, 912, 22), c.fill()), { inkW: 4 });
  f.lay((c) => (rr(c, BX + 18, 142, BW - 36, 872, 12), c.fill()), {
    h: 0.03,
    w: 4,
    mode: "over",
    base: 0.42,
    art: true,
    ink: "edge",
  });
  // what counts: the mark and everything above it, cut in close lines
  f.lay(
    (c) => {
      rr(c, BX + 18, 142, BW - 36, y(48) - 142, 12);
      c.clip();
      for (let k = 0; k < 74; k++)
        stroke(c, 3.2, [
          [BX, 150 + k * 11 + 40],
          [BX + BW, 150 + k * 11 - 40],
        ]);
    },
    { h: 0.07, w: 1.8, mode: "cut", eng: true }
  );
  rw_ln(
    f,
    0.46,
    6,
    (c) => {
      for (let v = 32; v <= 72; v += 2)
        stroke(c, v % 6 ? 4.5 : 7, [
          [BX + 18, y(v)],
          [BX + (v % 6 ? 42 : 60), y(v)],
        ]);
    },
    { h: 0.18 }
  );
  for (const v of [36, 42, 54, 60, 66]) ma_label(f, String(v), BX + 108, y(v) + 20, 60);
  // the bar at 48, held out by its arm
  rw_on(f, 0.5, 0.36, 17, (c) => (rr(c, BX - 12, y(48) - 19, 772, 38, 19), c.fill()), { inkW: 4 });
  rw_cut(f, 0.09, 5, (c) => {
    for (let k = 0; k < 13; k++)
      stroke(c, 5, [
        [366 + k * 38, y(48) + 14],
        [386 + k * 38, y(48) - 14],
      ]);
  });
  f.lay(ma_dots([[BX + 38, y(48)]], 27), { ...ma_NODE, mode: "over", base: 0.8 });
  // its sign
  for (const x of [452, 812])
    rw_ln(f, 0.4, 7, (c) =>
      stroke(c, 7, [
        [x, y(48) + 18],
        [x, 728],
      ])
    );
  rw_on(f, 0.4, 0.3, 20, (c) => (rr(c, 380, 722, 504, 244, 26), c.fill()), { inkW: 4 });
  f.lay((c) => (rr(c, 398, 740, 468, 208, 16), (c.lineWidth = 4), c.stroke()), {
    h: 0.07,
    w: 2,
    mode: "cut",
  });
  ma_label(f, "h ≥ 48", 632, 840, 132);
  rw_text(f, "at least 48", 632, 916, 58);
}

/* ---- Absolute value: a compass standing on 2, opened to 3. It meets the line at -1 and 5: |x - 2| = 3 ---- */
function mo_compass(f) {
  const u = 80,
    Y0 = 804,
    x = (v) => 520 + (v - 2) * u,
    r = 3 * u,
    hinge = [x(3.5), 262],
    N = [x(2), Y0],
    Q = [x(5), Y0];
  // paper, ruled
  rw_cut(f, 0.04, 3, (c) => {
    for (let k = 0; k < 14; k++)
      stroke(c, 3, [
        [60, 124 + k * u - 40],
        [980, 124 + k * u - 40],
      ]);
    for (let v = -3; v <= 7; v++)
      stroke(c, 3, [
        [x(v), 60],
        [x(v), 1120],
      ]);
  });
  // the arc it draws
  f.lay(
    (c) => (c.beginPath(), (c.lineWidth = 13), c.arc(N[0], Y0, r, Math.PI, 0), c.stroke()),
    LINE(13, { h: 0.34 })
  );
  // the number line
  f.lay(
    (c) => {
      stroke(c, 10, [
        [104, Y0],
        [936, Y0],
      ]);
      arrowAt(c, 110, Y0, Math.PI, 1.2);
      arrowAt(c, 930, Y0, 0, 1.2);
      for (let v = -2; v <= 6; v++)
        stroke(c, 7, [
          [x(v), Y0 - 18],
          [x(v), Y0 + 18],
        ]);
    },
    { h: 0.3, w: 5, mode: "over", base: 0.06, art: true, ink: "fill" }
  );
  ma_label(f, "−1", x(-1) - 12, Y0 + 96, 92);
  ma_label(f, "2", x(2), Y0 + 96, 92);
  ma_label(f, "5", x(5) + 6, Y0 + 96, 92);
  ma_label(f, "|x − 2| = 3", 520, 1046, 124);
  ma_label(f, "3", x(0.5), Y0 - 34, 84);
  ma_label(f, "3", x(3.42), Y0 - 34, 84);
  // the two legs, the same length, from one joint
  const leg = (to, w0, w1, stop) => {
    const p = (t) => [hinge[0] + (to[0] - hinge[0]) * t, hinge[1] + (to[1] - hinge[1]) * t],
      a = Math.atan2(to[1] - hinge[1], to[0] - hinge[0]),
      nx = -Math.sin(a),
      ny = Math.cos(a);
    const side = (t, w) => [p(t)[0] + nx * w, p(t)[1] + ny * w];
    rw_on(
      f,
      0.4,
      0.42,
      20,
      (c) => (poly(c, [side(0, w0), side(stop, w1), side(stop, -w1), side(0, -w0)]), c.fill()),
      { inkW: 4 }
    );
    rw_cut(f, 0.1, 5, (c) => stroke(c, 5, [p(0.13), p(stop - 0.09)]));
    return { p, a, side };
  };
  const pin = leg(N, 24, 15, 0.8),
    pen = leg(Q, 24, 15, 0.62);
  // the needle, in its screw
  rw_on(f, 0.34, 0.4, 8, (c) => (poly(c, [pin.side(0.78, 9), N, pin.side(0.78, -9)]), c.fill()));
  rw_on(f, 0.56, 0.32, 15, (c) =>
    rw_in(c, ...pin.p(0.8), pin.a, 1, (d) => (rr(d, -26, -25, 52, 50, 9), d.fill()))
  );
  rw_cut(f, 0.09, 4, (c) =>
    rw_in(c, ...pin.p(0.8), pin.a, 1, (d) => {
      for (const k of [-15, -5, 5, 15])
        stroke(d, 4, [
          [k, -22],
          [k, 22],
        ]);
    })
  );
  // the pencil, in its clamp
  rw_on(
    f,
    0.38,
    0.4,
    19,
    (c) =>
      rw_in(
        c,
        ...pen.p(0.76),
        pen.a,
        1,
        (d) => (
          poly(d, [
            [-150, -19],
            [84, -19],
            [84, 19],
            [-150, 19],
          ]),
          d.fill()
        )
      ),
    { inkW: 4 }
  );
  rw_cut(f, 0.08, 4, (c) =>
    rw_in(
      c,
      ...pen.p(0.76),
      pen.a,
      1,
      (d) => (
        stroke(d, 4, [
          [-146, -7],
          [82, -7],
        ]),
        stroke(d, 4, [
          [-146, 8],
          [82, 8],
        ])
      )
    )
  );
  const len = Math.hypot(Q[0] - hinge[0], Q[1] - hinge[1]) * 0.24;
  rw_on(
    f,
    0.36,
    0.36,
    16,
    (c) =>
      rw_in(
        c,
        ...pen.p(0.76),
        pen.a,
        1,
        (d) => (
          poly(d, [
            [84, -19],
            [len, -1],
            [len, 1],
            [84, 19],
          ]),
          d.fill()
        )
      ),
    { inkW: 4 }
  );
  f.lay(
    (c) =>
      rw_in(
        c,
        ...pen.p(0.76),
        pen.a,
        1,
        (d) => (
          poly(d, [
            [len - 20, -5],
            [len, 0],
            [len - 20, 5],
          ]),
          d.fill()
        )
      ),
    { h: 0.1, w: 4, art: true, ink: "fill" }
  );
  rw_on(f, 0.62, 0.3, 14, (c) =>
    rw_in(c, ...pen.p(0.63), pen.a, 1, (d) => (rr(d, -22, -34, 44, 68, 9), d.fill()))
  );
  rw_on(f, 0.8, 0.22, 14, (c) => rw_dot(c, ...pen.p(0.63), 15));
  // the joint and the grip
  rw_on(f, 0.5, 0.36, 15, (c) => (rr(c, hinge[0] - 17, 118, 34, 104, 12), c.fill()));
  rw_cut(f, 0.1, 4, (c) => {
    for (let k = 0; k < 8; k++)
      stroke(c, 4, [
        [hinge[0] - 15, 132 + k * 11],
        [hinge[0] + 15, 132 + k * 11],
      ]);
  });
  rw_on(f, 0.6, 0.42, 40, (c) => rw_dot(c, ...hinge, 58), { inkW: 4 });
  rw_cut(f, 0.1, 5, (c) => (c.beginPath(), c.arc(...hinge, 40, 0, 7), c.stroke()));
  rw_on(f, 0.92, 0.2, 18, (c) => rw_dot(c, ...hinge, 21));
  f.lay(
    (c) =>
      stroke(c, 5, [
        [hinge[0] - 11, hinge[1] + 8],
        [hinge[0] + 11, hinge[1] - 8],
      ]),
    { h: 0.12, w: 3, mode: "cut" }
  );
  f.lay(ma_dots([[x(-1), Y0], Q], 21), { ...ma_NODE, mode: "over", base: 0.5 });
  f.lay(ma_dots([N], 11), { ...ma_NODE, w: 10, mode: "over", base: 0.6 });
}

/* ---- Exponential functions, values and graphs: rice on a chessboard. Each square holds twice the one before ---- */
function mo_rice(f) {
  const g = 66,
    B = 872,
    xs = [212, 414, 616, 818],
    top = (k) => B - g * 2 ** k;
  // the plane behind: one line for each grain
  rw_cut(f, 0.05, 3.2, (c) => {
    for (let k = 0; k < 13; k++)
      stroke(c, 3.2, [
        [60, B - k * g],
        [980, B - k * g],
      ]);
    for (const q of [...xs.map((q) => q - 101), 919])
      stroke(c, 3.2, [
        [q, 60],
        [q, B],
      ]);
  });
  // the board, seen from its edge: two rows of squares and its side
  const row = (k, y0, y1, s0, s1) => {
    for (let i = -1; i < 5; i++) {
      const a = (v, s) => 515 + (v - 515) * s,
        l = 111 + i * 202,
        ps = [
          [a(l, s0), y0],
          [a(l + 202, s0), y0],
          [a(l + 202, s1), y1],
          [a(l, s1), y1],
        ],
        dark = (i + k) % 2 === 0;
      rw_on(f, 0.14, 0.06, 6, (c) => (poly(c, ps), c.fill()));
      if (dark)
        f.lay(
          (c) => {
            inField(c);
            poly(c, ps);
            c.clip();
            for (let q = 0; q < 26; q++)
              stroke(c, 5, [
                [ps[0][0] - 110 + q * 14, y1 + 4],
                [ps[0][0] - 60 + q * 14, y0 - 4],
              ]);
          },
          { h: 0.1, w: 2.5, art: true, ink: "fill" }
        );
    }
  };
  row(0, 834, 916, 0.93, 1.02);
  row(1, 916, 1012, 1.02, 1.13);
  rw_on(f, 0.2, 0.16, 12, (c) => (c.beginPath(), c.rect(60, 1012, 920, 58), c.fill()));
  rw_cut(
    f,
    0.08,
    4,
    (c) => (
      stroke(c, 4, [
        [60, 1028],
        [980, 1028],
      ]),
      stroke(c, 4, [
        [60, 1054],
        [980, 1054],
      ])
    )
  );
  // the grains, one on another
  seed = 29;
  xs.forEach((X, k) => {
    for (let i = 0; i < 2 ** k; i++) {
      const y = B - g * (i + 0.5),
        a = ran(-0.1, 0.1),
        dx = i ? ran(-7, 7) : 0;
      const put = (d) => (c) => rw_in(c, X + dx, y, a, 1, d);
      rw_on(
        f,
        0.3,
        0.5,
        31,
        put((d) => {
          d.beginPath();
          d.moveTo(-84, 6);
          d.bezierCurveTo(-88, -14, -52, -32, -6, -33);
          d.bezierCurveTo(34, -34, 58, -30, 68, -20);
          d.bezierCurveTo(66, -12, 72, -6, 82, -5);
          d.bezierCurveTo(90, 12, 60, 30, 14, 32);
          d.bezierCurveTo(-34, 34, -78, 26, -84, 6);
          d.fill();
        }),
        { inkW: 3 }
      );
      rw_cut(
        f,
        0.09,
        3.6,
        put((d) => {
          d.beginPath();
          d.moveTo(-48, 2);
          d.quadraticCurveTo(0, -11, 50, -4);
          d.stroke();
          d.beginPath();
          d.moveTo(-34, 16);
          d.quadraticCurveTo(2, 12, 34, 13);
          d.stroke();
        })
      );
    }
  });
  // the curve through the top of every pile
  const X = (t) => 212 + t * 202,
    Y = (t) => B - g * 2 ** t;
  f.lay(
    (c) => (
      inField(c),
      stroke(
        c,
        13,
        mo_line(120, (t) => [X(-0.66 + 4.0 * t), Y(-0.66 + 4.0 * t)])
      )
    ),
    { h: 0.34, w: 6.5, mode: "over", base: 0.5, art: true, ink: "fill" }
  );
  f.lay(
    ma_dots(
      xs.map((q, k) => [q, top(k)]),
      22
    ),
    { ...ma_NODE, mode: "over", base: 0.7 }
  );
  [
    ["1", -4, -42],
    ["2", -36, -34],
    ["4", -52, -26],
    ["8", -66, -6],
  ].forEach(([t, dx, dy], k) => ma_label(f, t, xs[k] + dx, top(k) + dy, 104));
  ma_label(f, "y = 2^{x}", 330, 262, 150);
}

/* ---- Interpreting nonlinear models: a ball thrown up, caught by the eye twice a second. h = -16t^2 + 64t ---- */
function mo_throw(f) {
  const G = 780,
    k = 8.1,
    X = (t) => 250 + 150 * t,
    Y = (t) => G - k * (64 * t - 16 * t * t),
    D = G - 872,
    S = (ps) => ps.map(([x, y]) => [x, y + D]);
  hills(f, [
    [
      [
        [60, 610],
        [170, 552],
        [268, 500],
        [380, 572],
        [500, 546],
        [620, 586],
        [740, 520],
        [850, 572],
        [980, 536],
      ],
      0,
      [
        [
          [268, 500],
          [258, 548],
          [280, 588],
        ],
        [
          [740, 520],
          [730, 566],
          [752, 606],
        ],
      ],
    ],
    [
      [
        [60, 706],
        [230, 680],
        [430, 702],
        [640, 672],
        [820, 698],
        [980, 680],
      ],
      0.05,
      null,
    ],
  ]);
  // the ground, with a mark for every half second
  const F = G + 42;
  rw_on(f, 0.1, 0.1, 12, (c) => (c.beginPath(), c.rect(60, F, 920, 300), c.fill()));
  rw_ln(
    f,
    0.18,
    7,
    (c) => {
      stroke(c, 7, [
        [330, F],
        [952, F],
      ]);
      for (let t = 1; t <= 4; t += 0.5)
        stroke(c, t % 1 ? 5 : 8, [
          [X(t), F],
          [X(t), F + (t % 1 ? 18 : 30)],
        ]);
    },
    { h: 0.18 }
  );
  // the way it went, and its middle
  f.lay(
    (c) => (
      c.setLineDash([20, 15]),
      stroke(
        c,
        8,
        mo_line(140, (q) => [X(4 * q), Y(4 * q)])
      )
    ),
    { h: 0.24, w: 4, art: true, ink: "fill" }
  );
  f.lay(
    (c) => (
      c.setLineDash([6, 15]),
      stroke(c, 7, [
        [X(2), Y(2) + 46],
        [X(2), F],
      ])
    ),
    { h: 0.2, w: 3.5, art: true, ink: "fill" }
  );
  for (const t of [0.5, 1, 1.5, 2.5, 3, 3.5]) {
    rw_on(f, 0.16, 0.22, 26, (c) => rw_dot(c, X(t), Y(t), 27), { inkW: 3 });
    rw_cut(
      f,
      0.06,
      3,
      (c) => (
        c.beginPath(),
        c.arc(X(t) - 34, Y(t), 26, -0.8, 0.8),
        c.stroke(),
        c.beginPath(),
        c.arc(X(t) + 34, Y(t), 26, 2.34, 3.94),
        c.stroke()
      )
    );
  }
  // the hand it left
  const arm = rw_spline(
    S([
      [40, 938],
      [110, 930],
      [168, 926],
      [206, 924],
      [234, 934],
      [266, 934],
      [298, 914],
      [326, 890],
      [340, 884],
      [348, 896],
      [336, 922],
      [312, 952],
      [276, 978],
      [226, 992],
      [160, 990],
      [100, 1000],
      [40, 1010],
    ])
  );
  rw_on(f, 0.34, 0.5, 44, (c) => (poly(c, arm), c.fill()), { inkW: 4 });
  rw_cut(f, 0.08, 4, (c) => {
    for (const ps of [
      [
        [338, 898],
        [312, 922],
        [282, 942],
      ],
      [
        [334, 914],
        [306, 940],
        [270, 958],
      ],
      [
        [320, 936],
        [292, 958],
        [256, 972],
      ],
      [
        [206, 930],
        [196, 948],
        [200, 966],
      ],
    ])
      stroke(c, 4, rw_spline(S(ps)));
  });
  rw_on(
    f,
    0.5,
    0.34,
    20,
    (c) => (
      poly(
        c,
        rw_spline(
          S([
            [150, 936],
            [170, 908],
            [184, 884],
            [196, 866],
            [210, 868],
            [212, 888],
            [208, 914],
            [212, 936],
            [190, 956],
            [150, 936],
          ])
        )
      ),
      c.fill()
    ),
    { inkW: 4 }
  );
  rw_cut(f, 0.07, 3, (c) => (c.beginPath(), c.arc(199, 878 + D, 9, 3.4, 5.9), c.stroke()));
  rw_on(
    f,
    0.56,
    0.34,
    20,
    (c) => (
      poly(
        c,
        S([
          [60, 914],
          [128, 912],
          [136, 1012],
          [60, 1026],
        ])
      ),
      c.fill()
    ),
    { inkW: 4 }
  );
  rw_cut(
    f,
    0.09,
    4,
    (c) => (
      stroke(
        c,
        4,
        S([
          [112, 916],
          [119, 1012],
        ])
      ),
      stroke(
        c,
        4,
        S([
          [100, 917],
          [106, 1014],
        ])
      )
    )
  );
  // the ball: as it starts, at its highest, as it lands
  for (const t of [0, 2, 4]) {
    const a = X(t),
      b = Y(t);
    rw_on(f, t ? 0.4 : 0.7, 0.56, 40, (c) => rw_dot(c, a, b, 42), { inkW: 4 });
    rw_cut(f, 0.1, 4.4, (c) => {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.arc(a + s * 54, b, 40, s > 0 ? 2.3 : -0.84, s > 0 ? 3.98 : 0.84);
        c.stroke();
        for (let i = -3; i <= 3; i++) {
          const q = (s > 0 ? Math.PI : 0) + i * 0.2,
            p = [a + s * 54 + 40 * Math.cos(q), b + 40 * Math.sin(q)];
          stroke(c, 3, [
            [p[0] - 6, p[1] - 3 * s],
            [p[0] + 6, p[1] + 3 * s],
          ]);
        }
      }
    });
  }
  ma_label(f, "64", X(2), Y(2) - 62, 116);
  ma_label(f, "0", 238, 976, 88);
  ma_label(f, "2", X(2), 930, 88);
  ma_label(f, "4", X(4), 930, 88);
  ma_label(f, "h = −16t^{2} + 64t", 540, 1070, 104);
}

/* ---- Scaling shapes: a glass cube, and one twice as wide. Eight of the first fill it ---- */
function mo_cubes(f) {
  const q = Math.cos(Math.PI / 6);
  /** a glass cube n small ones wide; (X, Y) its lowest corner, e the edge of a small one */
  const cube = (X, Y, e, n, base) => {
    const P = (a, b, c) => [X + (a - b) * e * q, Y - (a + b) * e * 0.5 - c * e],
      face = (ps, gx, gy, b) => rw_facet(f, ps, b, gx, gy, { ink: 3.4 });
    const S = e * n;
    face([P(0, 0, 0), P(n, 0, 0), P(n, 0, n), P(0, 0, n)], -0.05 / S, 0.12 / S, base + 0.1);
    face([P(0, 0, 0), P(0, n, 0), P(0, n, n), P(0, 0, n)], 0.3 / S, 0.1 / S, base + 0.1);
    face([P(0, 0, n), P(n, 0, n), P(n, n, n), P(0, n, n)], 0.02 / S, -0.34 / S, base + 0.16);
    const seg = (w, h, L, o = {}) =>
      f.lay((c) => L.forEach((ps) => stroke(c, w, ps)), {
        h,
        w: w / 2,
        mode: "cut",
        eng: true,
        ...o,
      });
    // what shows through the glass: the far edges, and where the small ones meet inside
    f.lay(
      (c) => (
        c.setLineDash([9, 10]),
        [
          [P(n, n, 0), P(0, n, 0)],
          [P(n, n, 0), P(n, 0, 0)],
          [P(n, n, 0), P(n, n, n)],
        ].forEach((ps) => stroke(c, 4, ps))
      ),
      { h: 0.1, w: 2, art: true, ink: "fill" }
    );
    // light in the glass
    seg(5, 0.045, [
      [P(0.7 * n, 0, 0.92 * n), P(0.92 * n, 0, 0.7 * n)],
      [P(0.82 * n, 0, 0.92 * n), P(0.92 * n, 0, 0.82 * n)],
      [P(0, 0.92 * n, 0.7 * n), P(0, 0.7 * n, 0.92 * n)],
      [P(0, 0.92 * n, 0.82 * n), P(0, 0.82 * n, 0.92 * n)],
    ]);
    const joins = [];
    for (let k = 1; k < n; k++)
      joins.push(
        [P(k, 0, 0), P(k, 0, n), P(k, n, n)],
        [P(0, k, 0), P(0, k, n), P(n, k, n)],
        [P(n, 0, k), P(0, 0, k), P(0, n, k)]
      );
    if (joins.length)
      f.lay((c) => joins.forEach((ps) => stroke(c, 9, ps)), {
        h: 0.2,
        w: 4.5,
        art: true,
        ink: "fill",
      });
    f.lay(
      (c) => {
        stroke(c, 12, [
          P(0, 0, 0),
          P(n, 0, 0),
          P(n, 0, n),
          P(n, n, n),
          P(0, n, n),
          P(0, n, 0),
          P(0, 0, 0),
        ]);
        stroke(c, 12, [P(0, n, n), P(0, 0, n), P(n, 0, n)]);
        stroke(c, 12, [P(0, 0, n), P(0, 0, 0)]);
      },
      { h: 0.32, w: 6, art: true, ink: "fill" }
    );
    f.lay(
      ma_dots(
        [P(0, 0, 0), P(n, 0, 0), P(0, n, 0), P(0, 0, n), P(n, 0, n), P(0, n, n), P(n, n, n)],
        11
      ),
      { h: 0.14, w: 10, art: true, ink: "fill" }
    );
    return P;
  };
  const e = 134,
    YB = 786,
    XB = 664,
    XS = 248;
  // the table: a sheet of the same triangles they stand on
  rw_cut(f, 0.045, 3, (c) => {
    c.beginPath();
    c.rect(60, 470, 920, 660);
    c.clip();
    for (let k = -14; k < 18; k++) {
      const x = XB + k * e * q;
      stroke(c, 3, [
        [x - 1200 * q, YB - 600],
        [x + 1200 * q, YB + 600],
      ]);
      stroke(c, 3, [
        [x + 1200 * q, YB - 600],
        [x - 1200 * q, YB + 600],
      ]);
    }
  });
  // where they stand
  for (const [X, n] of [
    [XS, 1],
    [XB, 2],
  ])
    f.lay(
      (c) => (
        poly(c, [
          [X, YB + 16],
          [X + n * e * q + 26, YB - n * e * 0.5 + 6],
          [X, YB - n * e - 6],
          [X - n * e * q - 26, YB - n * e * 0.5 + 6],
        ]),
        c.fill()
      ),
      { h: 0.09, w: 16, mode: "over", base: 0.02, art: true, ink: "edge" }
    );
  cube(XS, YB, e, 1, 0.14);
  cube(XB, YB, e, 2, 0.14);
  // how wide each is
  const span = (X, n, t) => {
    const a = [X + 26, YB + 44],
      b = [X + n * e * q + 26, YB + 44 - n * e * 0.5];
    ma_dim(f, a, b, 6);
    ma_label(f, t, (a[0] + b[0]) / 2 + 44, (a[1] + b[1]) / 2 + 66, 92);
  };
  span(XS, 1, "1");
  span(XB, 2, "2");
  ma_label(f, "2^{3} = 8", 520, 1024, 142);
}

/* ---- Function rules: a machine that does the same thing to every number. 5 goes in, 2x + 1, 11 comes out ---- */
function mo_machine(f) {
  // the floor
  rw_on(f, 0.05, 0.1, 12, (c) => (c.beginPath(), c.rect(60, 978, 920, 160), c.fill()));
  rw_cut(f, 0.05, 3.2, (c) => {
    for (let k = 0; k < 5; k++)
      stroke(c, 3.2, [
        [60, 1000 + k * 20],
        [980, 1000 + k * 20],
      ]);
  });
  // feet
  for (const x of [196, 548])
    rw_on(
      f,
      0.14,
      0.26,
      16,
      (c) => (
        poly(c, [
          [x, 900],
          [x + 74, 900],
          [x + 92, 988],
          [x - 18, 988],
        ]),
        c.fill()
      )
    );
  // the hopper
  rw_on(
    f,
    0.12,
    0.34,
    40,
    (c) => (
      poly(c, [
        [232, 330],
        [588, 330],
        [476, 484],
        [344, 484],
      ]),
      c.fill()
    ),
    { inkW: 4 }
  );
  rw_cut(f, 0.07, 4, (c) => {
    for (const [a, b] of [
      [300, 376],
      [368, 398],
      [452, 422],
      [520, 444],
    ])
      stroke(c, 4, [
        [a, 350],
        [b, 476],
      ]);
  });
  rw_on(
    f,
    0.36,
    0.22,
    14,
    (c) => (c.beginPath(), c.ellipse(410, 328, 194, 34, 0, 0, 7), c.fill()),
    { inkW: 4 }
  );
  f.lay((c) => (c.beginPath(), c.ellipse(410, 328, 166, 21, 0, 0, 7), c.fill()), {
    h: 0.34,
    w: 16,
    mode: "cut",
    ink: "edge",
  });
  // the body
  rw_on(f, 0.2, 0.42, 34, (c) => (rr(c, 150, 474, 520, 438, 44), c.fill()), { inkW: 4.5 });
  f.lay((c) => (rr(c, 174, 498, 472, 390, 28), (c.lineWidth = 5), c.stroke()), {
    h: 0.09,
    w: 2.6,
    mode: "cut",
  });
  for (const x of [198, 622])
    for (const y of [522, 864])
      f.lay(ma_dots([[x, y]], 11), { h: 0.14, w: 10, art: true, ink: "edge" });
  // its wheels, through a round window
  const V = [306, 610];
  f.lay((c) => rw_dot(c, ...V, 98), {
    h: 0.02,
    w: 3,
    mode: "over",
    base: 0.14,
    art: true,
    ink: "edge",
    inkW: 4,
  });
  const cog = (x, y, r, n, p, b) => {
    f.lay(
      (c) => (
        c.beginPath(),
        c.arc(...V, 94, 0, 7),
        c.clip(),
        rw_wheel(c, x, y, r, n, p, 8),
        c.fill()
      ),
      EDGE(b, 0.24, 10)
    );
    f.lay((c) => (c.beginPath(), c.arc(...V, 94, 0, 7), c.clip(), rw_dot(c, x, y, r * 0.5)), {
      h: 0.1,
      w: 6,
      mode: "cut",
      ink: "edge",
    });
    f.lay((c) => (c.beginPath(), c.arc(...V, 94, 0, 7), c.clip(), rw_dot(c, x, y, r * 0.2)), {
      h: 0.22,
      w: 6,
      art: true,
      ink: "edge",
    });
  };
  cog(274, 586, 56, 14, 0, 0.18);
  cog(358, 638, 38, 10, 0.2, 0.24);
  rw_ln(f, 0.6, 15, (c) => (c.beginPath(), c.arc(...V, 99, 0, 7), c.stroke()), { h: 0.24 });
  // its gauge
  const D = [522, 606];
  rw_on(f, 0.6, 0.2, 14, (c) => rw_dot(c, ...D, 78), { inkW: 4 });
  f.lay((c) => rw_dot(c, ...D, 62), {
    h: 0.03,
    w: 4,
    mode: "over",
    base: 0.6,
    art: true,
    ink: "edge",
  });
  f.lay(
    (c) => {
      for (let k = 0; k <= 8; k++) {
        const a = Math.PI * (0.86 + (k * 1.28) / 8),
          p = (r) => [D[0] + r * Math.cos(a), D[1] + r * Math.sin(a)];
        stroke(c, k % 4 ? 4 : 6, [p(k % 4 ? 48 : 42), p(56)]);
      }
      stroke(c, 7, [
        [D[0] - 8, D[1] + 11],
        [D[0] + 27, D[1] - 34],
      ]);
      rw_dot(c, ...D, 11);
    },
    { h: 0.22, w: 3, art: true, ink: "fill" }
  );
  // its rule
  rw_on(f, 0.6, 0.18, 14, (c) => (rr(c, 212, 738, 396, 128, 20), c.fill()), { inkW: 4 });
  ma_label(f, "2x + 1", 410, 838, 116);
  // the crank
  rw_on(f, 0.3, 0.26, 12, (c) => (rr(c, 100, 640, 62, 34, 8), c.fill()));
  rw_on(
    f,
    0.4,
    0.26,
    12,
    (c) => (
      poly(c, [
        [98, 646],
        [126, 646],
        [126, 548],
        [98, 548],
      ]),
      c.fill()
    )
  );
  rw_on(f, 0.5, 0.4, 22, (c) => rw_dot(c, 112, 540, 25));
  // the way out: a pipe, and its spout
  rw_on(
    f,
    0.3,
    0.34,
    34,
    (c) => (
      poly(c, [
        [660, 716],
        [748, 716],
        [852, 800],
        [852, 872],
        [742, 838],
        [660, 838],
      ]),
      c.fill()
    ),
    { inkW: 4 }
  );
  rw_cut(
    f,
    0.08,
    4.4,
    (c) => (
      stroke(c, 4.4, [
        [700, 720],
        [700, 834],
      ]),
      stroke(c, 4.4, [
        [718, 720],
        [718, 834],
      ])
    )
  );
  rw_on(f, 0.5, 0.2, 14, (c) => (rr(c, 652, 700, 32, 154, 10), c.fill()));
  rw_on(f, 0.4, 0.22, 12, (c) =>
    rw_in(c, 850, 836, 0.32, 1, (d) => (rr(d, -15, -54, 30, 108, 10), d.fill()))
  );
  // steam
  for (const [x, y, r] of [
    [628, 440, 17],
    [654, 404, 23],
    [692, 366, 29],
    [738, 336, 24],
  ])
    rw_on(f, 0.1, 0.3, r, (c) => rw_dot(c, x, y, r), { inkW: 3 });
  rw_on(f, 0.3, 0.3, 14, (c) => (rr(c, 604, 452, 34, 44, 7), c.fill()));
  // 5 goes in
  rw_on(f, 0.44, 0.44, 60, (c) => rw_dot(c, 410, 210, 82), { inkW: 4.5 });
  ma_label(f, "5", 410, 252, 128);
  f.lay(
    (c) => {
      for (const x of [286, 534])
        (stroke(c, 9, [
          [x, 176],
          [x, 256],
        ]),
          arrowAt(c, x, 272, Math.PI / 2, 1.1));
    },
    { h: 0.26, w: 4.5, art: true, ink: "fill" }
  );
  // 11 comes out
  rw_on(f, 0.44, 0.44, 60, (c) => rw_dot(c, 866, 950, 80), { inkW: 4.5 });
  ma_label(f, "11", 866, 990, 116);
}

/* ---- Similar triangles: the same sun over a person and a tree. 4 is to 3 as 12 is to 9 ---- */
function mo_shadows(f) {
  const u = 48,
    G = 868,
    X1 = 212,
    X2 = 500,
    T1 = [X1, G - 4 * u],
    T2 = [X2, G - 12 * u],
    E1 = [X1 + 3 * u, G],
    E2 = [X2 + 9 * u, G];
  hills(f, [
    [
      [
        [60, 690],
        [170, 646],
        [300, 676],
        [430, 618],
        [560, 664],
        [700, 600],
        [830, 660],
        [980, 624],
      ],
      0,
      [
        [
          [700, 600],
          [690, 650],
          [716, 700],
        ],
      ],
    ],
  ]);
  rw_on(f, 0.08, 0.1, 10, (c) => (c.beginPath(), c.rect(60, G, 920, 270), c.fill()));
  // each shadow lies on the ground, as long as its triangle
  for (const [a, b, h] of [
    [X1, E1[0], 13],
    [X2, E2[0], 24],
  ])
    f.lay(
      (c) => (
        c.beginPath(),
        c.moveTo(a - h * 1.4, G + h * 0.7),
        c.quadraticCurveTo((a + b) / 2, G - h * 0.1, b, G + 1),
        c.quadraticCurveTo((a + b) / 2, G + h * 2.5, a - h * 1.4, G + h * 0.7),
        c.fill()
      ),
      { h: 0.1, w: 10, mode: "cut", ink: "fill", art: true }
    );
  for (const [a, b, t] of [
    [X1, E1, T1],
    [X2, E2, T2],
  ])
    f.lay(
      (c) => {
        poly(c, [[a, G], b, t]);
        c.clip();
        for (let k = 0; k < 90; k++)
          stroke(c, 3, [
            [a - 700 + k * 15, G],
            [a - 700 + k * 15 + 525, G - 700],
          ]);
      },
      { h: 0.07, w: 1.7, mode: "cut", eng: true }
    );
  // the light: two rays of one sun, side by side
  const ray = (t, e) =>
    f.lay(
      (c) => {
        inField(c);
        stroke(c, 9, [t, e]);
        c.setLineDash([18, 15]);
        stroke(c, 7, [t, [t[0] - 240, t[1] - 320]]);
      },
      { h: 0.3, w: 4.5, mode: "over", base: 0.14, art: true, ink: "fill" }
    );
  ray(T1, E1);
  ray(T2, E2);
  for (const [r, w] of [
    [92, 6],
    [128, 5],
    [164, 4],
  ])
    f.lay(
      (c) => (
        inField(c),
        (c.lineWidth = w),
        c.setLineDash([22, 14]),
        c.beginPath(),
        c.arc(150, 160, r, 0, 7),
        c.stroke()
      ),
      { h: 0.1, w: w / 2, art: true, ink: "fill" }
    );
  rw_on(f, 0.14, 0.4, 56, (c) => rw_dot(c, 150, 160, 62));
  // the tree, 12 tall: boughs that hang, each row over the one below
  seed = 11;
  const tall = 12 * u,
    wide = 92;
  rw_on(
    f,
    0.2,
    0.2,
    9,
    (c) => (
      poly(c, [
        [X2 - 11, G - 90],
        [X2 + 11, G - 90],
        [X2 + 15, G + 4],
        [X2 - 15, G + 4],
      ]),
      c.fill()
    )
  );
  const rows = 9;
  for (let k = 0; k < rows; k++) {
    const q = k / rows,
      y = G - 52 - (tall - 52) * (1 - Math.pow(1 - q, 1.12)) * 0.99,
      w = wide * Math.pow(1 - q, 0.86) + 9,
      up = k === rows - 1 ? y - T2[1] : (tall / rows) * 1.75 * (1 - 0.3 * q);
    const n = Math.max(3, Math.round(7 * (1 - q)));
    rw_on(
      f,
      0.22 + k * 0.016,
      0.24,
      15,
      (c) => {
        c.beginPath();
        c.moveTo(X2, y - up);
        c.quadraticCurveTo(X2 + w * 0.3, y - up * 0.42, X2 + w, y + 6);
        for (let i = n; i > -n; i--) {
          const a = (i / n) * w,
            b = ((i - 1) / n) * w,
            d = 15 * (1 - q * 0.5);
          c.quadraticCurveTo(
            X2 + (a + b) / 2 + (b - a) * 0.2,
            y + 6 + d + ran(0, 7) + 9 * (1 - Math.abs(i / n)),
            X2 + b,
            y + 4 + 11 * (1 - Math.abs((i - 1) / n))
          );
        }
        c.quadraticCurveTo(X2 - w * 0.3, y - up * 0.42, X2, y - up);
        c.fill();
      },
      { inkW: 3.4 }
    );
    rw_cut(f, 0.07, 3.4, (c) => {
      for (let i = -n + 1; i < n; i++) {
        const x = (i / n) * w;
        c.beginPath();
        c.moveTo(X2 + x * 0.42, y - up * 0.34);
        c.quadraticCurveTo(X2 + x * 0.7, y - up * 0.2, X2 + x * 0.94, y - 2);
        c.stroke();
      }
    });
  }
  // the person, 4 tall, in a coat and a hat, seen from behind
  const p = (x, y) => [X1 + x * 0.9, G - y * 0.9];
  rw_on(f, 0.3, 0.26, 9, (c) => {
    for (const s of [-1, 1])
      (poly(c, [p(s * 3, 84), p(s * 27, 84), p(s * 22, 8), p(s * 6, 8)]), c.fill());
  });
  rw_on(f, 0.34, 0.2, 7, (c) => {
    for (const s of [-1, 1]) (rr(c, X1 + (s > 0 ? 3 : -31), G - 12, 28, 14, 6), c.fill());
  });
  for (const s of [-1, 1])
    rw_on(
      f,
      0.3,
      0.26,
      9,
      (c) => (
        poly(
          c,
          rw_spline([
            p(s * 24, 152),
            p(s * 38, 140),
            p(s * 45, 106),
            p(s * 43, 76),
            p(s * 32, 76),
            p(s * 30, 108),
            p(s * 22, 134),
            p(s * 24, 152),
          ])
        ),
        c.fill()
      )
    );
  rw_on(
    f,
    0.4,
    0.34,
    26,
    (c) => (
      c.beginPath(),
      c.moveTo(...p(-13, 162)),
      c.quadraticCurveTo(...p(-32, 158), ...p(-31, 136)),
      c.lineTo(...p(-36, 64)),
      c.quadraticCurveTo(...p(0, 54), ...p(36, 64)),
      c.lineTo(...p(31, 136)),
      c.quadraticCurveTo(...p(32, 158), ...p(13, 162)),
      c.closePath(),
      c.fill()
    )
  );
  rw_cut(
    f,
    0.08,
    3.4,
    (c) => (stroke(c, 3.4, [p(0, 148), p(0, 62)]), stroke(c, 3.4, [p(-31, 104), p(31, 104)]))
  );
  rw_on(f, 0.44, 0.34, 20, (c) => rw_dot(c, ...p(0, 178), 21));
  rw_on(f, 0.6, 0.2, 8, (c) => (c.beginPath(), c.ellipse(...p(0, 189), 35, 8, 0, 0, 7), c.fill()));
  rw_on(
    f,
    0.6,
    0.28,
    14,
    (c) => (
      c.beginPath(),
      c.moveTo(...p(-22, 190)),
      c.quadraticCurveTo(...p(-20, 213), ...p(0, 212)),
      c.quadraticCurveTo(...p(20, 213), ...p(22, 190)),
      c.closePath(),
      c.fill()
    )
  );
  // the angle they share
  for (const [e, r] of [
    [E1, 46],
    [E2, 78],
  ])
    f.lay(
      (c) => (
        (c.lineWidth = 7),
        c.beginPath(),
        c.arc(...e, r, Math.PI, Math.PI + Math.atan2(4, 3)),
        c.stroke()
      ),
      { h: 0.26, w: 3.5, mode: "over", base: 0.14, art: true, ink: "fill" }
    );
  f.lay((c) => (stroke(c, 8, [[X1, G], E1]), stroke(c, 8, [[X2, G], E2])), {
    h: 0.26,
    w: 4,
    mode: "over",
    base: 0.2,
    art: true,
    ink: "fill",
  });
  // how tall each stands, and how far its shadow goes
  ma_dim(f, [156, G], [156, T1[1]], 6);
  ma_dim(f, [380, G], [380, T2[1]], 6);
  ma_label(f, "4", 118, G - 72, 76);
  ma_label(f, "12", 316, G - 6.4 * u, 92);
  ma_dim(f, [X1, G + 58], [E1[0], G + 58], 6);
  ma_dim(f, [X2, G + 58], [E2[0], G + 58], 6);
  ma_label(f, "3", (X1 + E1[0]) / 2, G + 162, 92);
  ma_label(f, "9", (X2 + E2[0]) / 2, G + 162, 92);
}
Object.assign(SKILLS, {
  mo_puzzle: { skill: "m-rearranging-formulas", art: mo_puzzle, c: [235, 777], start: [235, 777] },
  mo_thread: { skill: "m-writing-lines", art: mo_thread, c: [226, 672], start: [226, 672] },
  mo_ride: { skill: "m-inequalities-from-words", art: mo_ride, c: [166, 656], start: [166, 656] },
  mo_compass: { skill: "m-absolute-value", art: mo_compass, c: [520, 804], start: [520, 804] },
  mo_rice: { skill: "m-exponential-values", art: mo_rice, c: [212, 806], start: [212, 806] },
  mo_throw: { skill: "m-meaning-nonlinear", art: mo_throw, c: [550, 256], start: [250, 812] },
  mo_cubes: { skill: "m-scaling-shapes", art: mo_cubes, c: [664, 518], start: [248, 786] },
  mo_machine: {
    skill: "m-functions-and-transformations",
    art: mo_machine,
    c: [410, 210],
    start: [410, 210],
  },
  mo_shadows: { skill: "m-triangles", art: mo_shadows, c: [150, 160], start: [150, 160] },
});
