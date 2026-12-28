// The three Rhetorical synthesis cards of December 25, 2026: one skill became three, each with a picture of its own.

/** a butterfly, wings open, pinned flat. s: its size, a: how it is turned, base: how high it lies */
function mo_butterfly(f, X, Y, s, a, base) {
  const at = (d) => (c) => rw_in(c, X, Y, a, s, d),
    both = (d) =>
      at((c) => {
        for (const k of [1, -1]) (c.save(), c.scale(k, 1), d(c), c.restore());
      });
  const hind = (c) => {
      c.beginPath();
      c.moveTo(6, 2);
      c.bezierCurveTo(60, -14, 132, 4, 152, 46);
      c.bezierCurveTo(164, 78, 146, 106, 128, 122);
      c.bezierCurveTo(130, 146, 128, 168, 112, 186);
      c.bezierCurveTo(100, 166, 98, 146, 90, 136);
      c.bezierCurveTo(60, 146, 24, 108, 6, 44);
      c.closePath();
    },
    fore = (c) => {
      c.beginPath();
      c.moveTo(6, -34);
      c.bezierCurveTo(46, -104, 128, -160, 204, -166);
      c.bezierCurveTo(222, -164, 218, -142, 210, -124);
      c.bezierCurveTo(198, -92, 194, -58, 176, -24);
      c.bezierCurveTo(150, 14, 66, 12, 6, 8);
      c.closePath();
    };
  // its shadow, then the lower wings, then the upper
  for (const [w, b, h] of [
    [hind, base, 0.2],
    [fore, base + 0.08, 0.22],
  ]) {
    rw_on(
      f,
      b,
      h,
      16 * s,
      both((c) => (w(c), c.fill())),
      { inkW: 2 + 1.6 * s }
    );
    rw_on(
      f,
      b + h * 0.55,
      0.05,
      5 * s,
      both(
        (c) => (
          c.translate(w === fore ? 16 : 14, w === fore ? -9 : 8),
          c.scale(0.8, 0.8),
          w(c),
          c.fill()
        )
      ),
      { inkW: 1.6 + 0.8 * s }
    );
  }
  rw_cut(
    f,
    0.08,
    4.6 * s,
    both((c) => {
      c.lineWidth = 4.6;
      for (const [x, y, u, v, p, q] of [
        [8, -26, 78, -92, 180, -146],
        [8, -22, 96, -70, 188, -104],
        [8, -16, 96, -42, 180, -62],
        [8, -8, 84, -18, 162, -24],
        [8, 8, 74, 20, 136, 46],
        [8, 16, 66, 48, 126, 90],
        [8, 26, 44, 70, 98, 124],
      ]) {
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(u, v, p, q);
        c.stroke();
      }
    })
  );
  // spots along the edge, and an eye on each lower wing
  f.lay(
    both((c) => {
      for (const [x, y, r] of [
        [196, -142, 6],
        [196, -116, 7],
        [188, -88, 7],
        [180, -60, 7],
        [168, -32, 7],
        [138, 62, 7],
        [130, 84, 7],
      ])
        rw_dot(c, x, y, r);
    }),
    { h: 0.14, w: 6 * s, art: true, ink: "fill" }
  );
  f.lay(
    both(
      (c) => (
        c.beginPath(),
        (c.lineWidth = 6),
        c.arc(92, 96, 16, 0, 7),
        c.stroke(),
        rw_dot(c, 92, 96, 6)
      )
    ),
    { h: 0.14, w: 3 * s, art: true, ink: "fill" }
  );
  // body and feelers
  rw_ln(
    f,
    base + 0.2,
    4.6 * s,
    both((c) => {
      c.lineWidth = 4.6;
      c.beginPath();
      c.moveTo(4, -56);
      c.quadraticCurveTo(16, -112, 52, -140);
      c.stroke();
      rw_dot(c, 54, -142, 6);
    }),
    { h: 0.16 }
  );
  rw_on(
    f,
    base + 0.24,
    0.3,
    11 * s,
    at((c) => (c.beginPath(), c.ellipse(0, 42, 11, 58, 0, 0, 7), c.fill()))
  );
  rw_on(
    f,
    base + 0.28,
    0.32,
    14 * s,
    at((c) => (c.beginPath(), c.ellipse(0, -22, 15, 31, 0, 0, 7), c.fill()))
  );
  rw_on(
    f,
    base + 0.3,
    0.26,
    11 * s,
    at((c) => rw_dot(c, 0, -56, 12))
  );
  rw_cut(
    f,
    0.07,
    3.6 * s,
    at((c) => {
      c.lineWidth = 3.6;
      for (let k = 0; k < 5; k++)
        stroke(c, 3.6, [
          [-10, 16 + k * 16],
          [10, 16 + k * 16],
        ]);
    })
  );
}

/* ---- Rhetorical synthesis, examples and claims: a tray of butterflies, and the one lifted out as the example ---- */
function mo_tray(f) {
  const X0 = 118,
    Y0 = 560,
    cw = 268,
    ch = 258,
    cell = (i, j) => [X0 + cw * (i + 0.5), Y0 + ch * (j + 0.5)];
  // the case, its rails, its lining
  rw_on(f, 0.1, 0.4, 26, (c) => (rr(c, X0 - 40, Y0 - 40, cw * 3 + 80, ch * 2 + 80, 26), c.fill()), {
    inkW: 4,
  });
  rw_cut(f, 0.06, 4, (c) => (rr(c, X0 - 24, Y0 - 24, cw * 3 + 48, ch * 2 + 48, 16), c.stroke()));
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      const [x, y] = cell(i, j);
      f.lay((c) => (rr(c, x - cw / 2 + 9, y - ch / 2 + 9, cw - 18, ch - 18, 10), c.fill()), {
        h: 0.03,
        w: 5,
        mode: "over",
        base: 0.08,
        art: true,
        ink: "edge",
        inkW: 3.4,
      });
      rw_cut(
        f,
        0.035,
        2.6,
        (c) => {
          rr(c, x - cw / 2 + 11, y - ch / 2 + 11, cw - 22, ch - 22, 9);
          c.clip();
          for (let q = -9; q <= 9; q++)
            (stroke(c, 2.6, [
              [x + q * 15, y - 130],
              [x + q * 15, y + 130],
            ]),
              stroke(c, 2.6, [
                [x - 134, y + q * 15],
                [x + 134, y + q * 15],
              ]));
        },
        { eng: false }
      );
      if (i === 1 && j === 0) continue;
      mo_butterfly(
        f,
        x,
        y + 4,
        0.54,
        [
          [-0.05, 0.04],
          [0, -0.06],
          [0.05, 0.03],
        ][i][j],
        0.13
      );
      f.lay((c) => rw_dot(c, x, y - 8, 5.5), {
        h: 0.24,
        w: 5,
        mode: "over",
        base: 0.7,
        art: true,
        ink: "fill",
      });
    }
  // the place it was lifted from: its outline, and the hole its pin left
  const [ex, ey] = cell(1, 0);
  f.lay(
    (c) =>
      rw_in(c, ex, ey + 4, 0, 0.54, (d) => {
        d.setLineDash([20, 17]);
        d.lineWidth = 9;
        for (const k of [1, -1]) {
          d.save();
          d.scale(k, 1);
          d.beginPath();
          d.moveTo(4, -34);
          d.bezierCurveTo(46, -104, 128, -160, 204, -166);
          d.bezierCurveTo(222, -164, 218, -142, 210, -124);
          d.bezierCurveTo(198, -92, 194, -58, 176, -24);
          d.quadraticCurveTo(160, -2, 130, 10);
          d.bezierCurveTo(168, 40, 156, 96, 128, 122);
          d.bezierCurveTo(130, 146, 128, 168, 112, 186);
          d.bezierCurveTo(100, 166, 98, 146, 90, 136);
          d.bezierCurveTo(60, 146, 24, 108, 4, 60);
          d.stroke();
          d.restore();
        }
      }),
    { h: 0.13, w: 2.5, art: true, ink: "fill" }
  );
  f.lay((c) => rw_dot(c, ex, ey - 8, 6), { h: 0.12, w: 6, mode: "cut", ink: "fill" });
  // the way up, and the example
  for (const s of [-1, 1])
    f.lay(
      (c) => (
        c.setLineDash([5, 15]),
        stroke(c, 7, [
          [520 + s * 58, 648],
          [520 + s * 58, 520],
        ])
      ),
      { h: 0.18, w: 3.5, mode: "over", base: 0.5, art: true, ink: "fill" }
    );
  f.lay(
    (c) => {
      c.lineWidth = 3;
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * PI2,
          q = i % 2 ? 1 : 0.93;
        stroke(c, 3.4, [
          [520 + 372 * q * Math.cos(a), 306 + 218 * q * Math.sin(a)],
          [520 + 392 * Math.cos(a), 306 + 232 * Math.sin(a)],
        ]);
      }
    },
    { h: 0.08, w: 1.8, art: true, ink: "fill" }
  );
  mo_butterfly(f, 520, 326, 1.36, 0, 0.36);
}

/** a house front: walls, a gable or a flat eave, windows in rows, a door. (x, y): the middle of its foot */
function mo_house(f, x, y, w, h, roof, base, o = {}) {
  const L = x - w / 2,
    R = x + w / 2,
    T = y - h,
    side = o.side ?? 0,
    sw = Math.abs(side) * w;
  if (side) {
    // the wall that turns away, and its roof
    const a = side > 0 ? R : L,
      b = a + Math.sign(side) * sw;
    rw_on(
      f,
      base - 0.05,
      0.14,
      8,
      (c) => (
        poly(c, [
          [a, y],
          [b, y - sw * 0.2],
          [b, T + 6],
          [a, T],
        ]),
        c.fill()
      )
    );
    rw_on(
      f,
      base - 0.02,
      0.16,
      8,
      (c) => (
        poly(c, [
          [x, T - roof],
          [x + Math.sign(side) * sw, T - roof + 5],
          [b + Math.sign(side) * 7, T + 13],
          [a, T + 5],
        ]),
        c.fill()
      )
    );
    rw_cut(f, 0.06, 3, (c) => {
      for (let k = 1; k < 4; k++)
        stroke(c, 3, [
          [x + (a - x) * (k / 4), T - roof * (1 - k / 4)],
          [
            x + Math.sign(side) * sw + (b - x - Math.sign(side) * sw) * (k / 4),
            T + 5 - roof * (1 - k / 4),
          ],
        ]);
    });
  }
  rw_on(
    f,
    base,
    0.2,
    10,
    (c) => (
      poly(c, [
        [L, y],
        [L, T],
        [x, T - roof],
        [R, T],
        [R, y],
      ]),
      c.fill()
    ),
    { inkW: 3 }
  );
  rw_ln(
    f,
    base + 0.14,
    9,
    (c) =>
      stroke(c, 9, [
        [L - 7, T + 6],
        [x, T - roof],
        [R + 7, T + 6],
      ]),
    { h: 0.16 }
  );
  const win = (a, b, ww, hh) => {
    f.lay((c) => (inField(c), rr(c, a - ww / 2, b - hh / 2, ww, hh, 3), c.fill()), {
      h: 0.12,
      w: 5,
      mode: "cut",
      ink: "edge",
    });
    f.lay(
      (c) => (
        inField(c),
        stroke(c, 3, [
          [a, b - hh / 2],
          [a, b + hh / 2],
        ]),
        stroke(c, 3, [
          [a - ww / 2, b],
          [a + ww / 2, b],
        ])
      ),
      { h: 0.1, w: 1.5, art: true, ink: "fill" }
    );
  };
  for (const [a, b, ww = 20, hh = 26] of o.windows ?? []) win(x + a, y - b, ww, hh);
  if (o.door !== undefined) {
    f.lay(
      (c) => (
        inField(c),
        c.beginPath(),
        c.moveTo(x + o.door - 12, y),
        c.lineTo(x + o.door - 12, y - 30),
        c.arc(x + o.door, y - 30, 12, Math.PI, 0),
        c.lineTo(x + o.door + 12, y),
        c.fill()
      ),
      { h: 0.1, w: 6, mode: "cut", ink: "edge" }
    );
  }
  if (o.smoke) {
    const cxx = x + o.smoke;
    rw_on(
      f,
      base + 0.04,
      0.2,
      7,
      (c) => (c.beginPath(), c.rect(cxx - 10, T - roof * 0.94, 20, roof * 0.6), c.fill())
    );
    rw_ln(
      f,
      0.12,
      6,
      (c) => (
        c.beginPath(),
        c.moveTo(cxx, T - roof - 8),
        c.bezierCurveTo(cxx - 22, T - roof - 36, cxx + 26, T - roof - 52, cxx + 4, T - roof - 88),
        c.stroke()
      ),
      { h: 0.12 }
    );
  }
}

/* ---- Rhetorical synthesis, introductions and explanations: an open book, and a whole town stands up from its pages ---- */
function mo_book(f) {
  /** a point of the open pages: u from -1 (left edge) to 1, v from 0 (far) to 1 (near) */
  const P = (u, v) => [
    520 + u * (352 + 74 * v),
    762 +
      238 * v -
      46 * Math.sin(Math.PI * Math.pow(Math.abs(u), 0.62)) * (0.8 + 0.3 * v) +
      22 * (1 - Math.abs(u)),
  ];
  const far = (n = 60) => mo_line(n, (t) => P(2 * t - 1, 0)),
    near = (d = 0, n = 60) => mo_line(n, (t) => (([x, y]) => [x, y + d])(P(1 - 2 * t, 1)));
  // hills behind, and light from the page
  hills(f, [
    [
      [
        [60, 560],
        [180, 500],
        [300, 548],
        [430, 470],
        [560, 536],
        [690, 462],
        [820, 540],
        [980, 486],
      ],
      0,
      [
        [
          [430, 470],
          [420, 520],
          [446, 570],
        ],
        [
          [690, 462],
          [682, 512],
          [706, 562],
        ],
      ],
    ],
  ]);
  // cover, the block of pages, the open spread
  rw_on(
    f,
    0.1,
    0.3,
    18,
    (c) => (
      poly(c, [
        ...far().map(([x, y]) => [x + (x - 520) * 0.05, y + 8]),
        ...near(66).map(([x, y]) => [x + (x - 520) * 0.05, y]),
      ]),
      c.fill()
    ),
    { inkW: 4 }
  );
  for (let k = 4; k >= 0; k--)
    rw_on(
      f,
      0.24 + (4 - k) * 0.03,
      0.1,
      6,
      (c) => (poly(c, [...far(), ...near(10 + k * 9)]), c.fill()),
      { inkW: 2.4 }
    );
  rw_on(f, 0.4, 0.14, 40, (c) => (poly(c, [...far(), ...near()]), c.fill()), { inkW: 3.4 });
  f.lay((c) => (inField(c), stroke(c, 9, [P(0, 0), P(0, 1)])), {
    h: 0.16,
    w: 5,
    mode: "cut",
    ink: "fill",
  });
  // its lines of print, broken by the road
  const road = (v) => 0.02 + 0.16 * Math.sin(v * 3.4 + 0.4);
  rw_cut(f, 0.09, 6, (c) => {
    for (let k = 0; k < 6; k++) {
      const v = 0.5 + k * 0.085;
      for (const [a, b] of [
        [-0.9, -0.12],
        [0.3, 0.9],
      ])
        stroke(
          c,
          6,
          mo_line(24, (t) => P(a + (b - a) * (k === 5 && a < 0 ? 0.6 : 1) * t, v))
        );
    }
  });
  // the road, out of the book's foot and into the town
  rw_on(
    f,
    0.54,
    0.08,
    8,
    (c) => {
      const L = mo_line(30, (t) => P(road(t) - 0.02 - 0.075 * t, t)),
        R = mo_line(30, (t) => P(road(t) + 0.05 + 0.095 * t, t));
      poly(c, [...L, ...R.reverse()]);
      c.fill();
    },
    { inkW: 3 }
  );
  rw_cut(
    f,
    0.06,
    4,
    (c) => (
      c.setLineDash([16, 14]),
      stroke(
        c,
        4,
        mo_line(30, (t) => P(road(t) + 0.02 + 0.01 * t, t))
      )
    )
  );
  // the town, from the back to the front: each stands on the page
  const on = (u, v) => P(u, v);
  seed = 13;
  const house = (u, v, w, h, r, b, o) => mo_house(f, ...on(u, v), w, h, r, b, o);
  const tree = (u, v, h, b) => pine(f, ...on(u, v), h, b);
  tree(-0.9, 0.08, 190, 0.44);
  tree(0.92, 0.06, 210, 0.44);
  house(-0.68, 0.04, 108, 196, 62, 0.46, {
    windows: [
      [-26, 150],
      [26, 150],
      [-26, 96],
      [26, 96],
      [0, 198, 18, 18],
    ],
    side: 0.36,
  });
  house(0.66, 0.04, 112, 214, 58, 0.46, {
    windows: [
      [-28, 172],
      [28, 172],
      [-28, 116],
      [28, 116],
      [-28, 62],
      [28, 62],
    ],
    side: -0.34,
    smoke: 34,
  });
  // the clock tower over the fold
  const [tx, ty] = on(-0.14, 0.02);
  mo_house(f, tx, ty, 124, 356, 150, 0.52, {
    windows: [
      [-28, 60, 20, 44],
      [28, 60, 20, 44],
      [-28, 140, 20, 44],
      [28, 140, 20, 44],
    ],
    side: 0.24,
  });
  rw_ln(
    f,
    0.6,
    7,
    (c) => (
      stroke(c, 7, [
        [tx - 66, ty - 204],
        [tx + 66, ty - 204],
      ]),
      stroke(c, 7, [
        [tx - 66, ty - 350],
        [tx + 66, ty - 350],
      ]),
      stroke(c, 6, [
        [tx, ty - 500],
        [tx, ty - 556],
      ]),
      rw_dot(c, tx, ty - 556, 9)
    ),
    { h: 0.16 }
  );
  rw_on(f, 0.7, 0.16, 10, (c) => rw_dot(c, tx, ty - 278, 47), { inkW: 4 });
  f.lay(
    (c) => {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * PI2;
        stroke(c, 5, [
          [tx + 32 * Math.cos(a), ty - 278 + 32 * Math.sin(a)],
          [tx + 39 * Math.cos(a), ty - 278 + 39 * Math.sin(a)],
        ]);
      }
      stroke(c, 7, [
        [tx, ty - 278],
        [tx, ty - 306],
      ]);
      stroke(c, 7, [
        [tx, ty - 278],
        [tx + 18, ty - 268],
      ]);
    },
    { h: 0.18, w: 3, art: true, ink: "fill" }
  );
  house(0.26, 0.08, 118, 150, 66, 0.56, {
    windows: [
      [-30, 106],
      [30, 106],
      [30, 48],
      [0, 164, 18, 18],
    ],
    door: -26,
    side: 0.3,
    smoke: -30,
  });
  house(-0.46, 0.22, 122, 124, 62, 0.62, {
    windows: [
      [-32, 84],
      [32, 84],
      [-32, 34],
      [0, 138, 18, 18],
    ],
    door: 28,
    side: -0.24,
  });
  house(0.6, 0.26, 116, 104, 60, 0.62, {
    windows: [
      [-30, 66],
      [30, 66],
    ],
    door: 0,
    side: 0.26,
  });
  tree(-0.78, 0.26, 128, 0.62);
  tree(0.38, 0.34, 104, 0.66);
  tree(0.86, 0.32, 132, 0.62);
  tree(-0.24, 0.36, 92, 0.68);
}

/** a nugget: a rough lump the river has rolled about; solid metal on the blue of Platinum (`solid`) */
function mo_nugget(f, x, y, r, turn, base, solid) {
  seed = Math.round(x * 7 + y);
  const cos = Math.cos(turn),
    sin = Math.sin(turn);
  const at = (q, a) => {
    const u = r * q * 1.16 * Math.cos(a),
      v = r * q * 0.8 * Math.sin(a);
    return [x + u * cos - v * sin, y + u * sin + v * cos];
  };
  const n = 13,
    rim = Array.from({ length: n }, (_, i) =>
      at(ran(0.72, 1.14), ((i + ran(-0.25, 0.25)) / n) * PI2)
    );
  const shape = (c, pts) => {
    c.beginPath();
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    c.moveTo(...mid(pts.at(-1), pts[0]));
    pts.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % pts.length])));
    c.closePath();
  };
  const lump = (c) => {
    c.lineJoin = "round";
    c.lineWidth = r * 0.16;
    shape(c, rim);
    c.fill();
    c.stroke();
  };
  // where it lies, and the lump
  f.lay((c) => (c.translate(5, 9), lump(c)), { h: 0.1, w: 12, mode: "cut", ink: "edge", inkW: 5 });
  f.lay(lump, {
    h: 0.4,
    w: r * 0.5,
    mode: "over",
    base,
    art: true,
    ink: solid ? "fill" : "edge",
    inkW: 4.5,
  });
  // hammered all over by stones: shallow hollows, one into the next
  for (let i = 0; i < 26; i++) {
    const p = at(Math.sqrt(i / 26) * 0.86, i * 2.4),
      k = r * ran(0.13, 0.21);
    f.lay((c) => (c.beginPath(), c.ellipse(...p, k * 1.25, k, rnd() * 3, 0, 7), c.fill()), {
      h: 0.085,
      w: k,
      shape: "smooth",
      mode: "cut",
    });
  }
}

/* ---- Rhetorical synthesis, key facts: a gold pan. The sand washes out over its lip, and three nuggets stay ---- */
function mo_pan(f, rank) {
  const X = 532,
    Y = 462,
    RX = 396,
    RY = 326,
    lip = (r, a) => [X + RX * r * Math.cos(a), Y + RY * r * Math.sin(a)],
    A = 2.2,
    S = [288, 1010];
  const oval = (r) => (c) => (c.beginPath(), c.ellipse(X, Y, RX * r, RY * r, 0, 0, 7));
  // the river under it: rings run out from where the sand falls
  ma_surf(
    f,
    (c) => (inField(c), c.beginPath(), c.rect(60, 60, 920, 1072), c.fill()),
    (x, y) => {
      const d = Math.hypot(x - S[0], (y - S[1]) / 0.4);
      return (
        0.05 +
        0.05 * Math.cos((PI2 * d) / 58) * Math.exp(-d / 330) +
        0.018 *
          Math.sin(y * 0.11 + 2.4 * Math.sin(x * 0.009) + 1.2 * Math.sin(x * 0.021 + y * 0.013))
      );
    }
  );
  seed = 41;
  f.lay(
    (c) => {
      inField(c);
      for (let k = 0; k < 46; k++) {
        const x = ran(60, 900),
          y = ran(90, 1110),
          L = ran(50, 150);
        c.lineWidth = 3.4;
        c.beginPath();
        for (let i = 0; i <= 18; i++) c.lineTo(x + (L * i) / 18, y + 5 * Math.sin(i * 0.42 + k));
        c.stroke();
      }
    },
    { h: 0.07, w: 2, art: true, ink: "fill" }
  );
  // the pan: a rolled rim, a wall that slopes, a flat floor
  rw_on(f, 0.2, 0.46, 24, (c) => (oval(1)(c), c.fill()), { inkW: 5 });
  ma_surf(
    f,
    (c) => (oval(0.93)(c), c.fill()),
    (x, y) => {
      const d = Math.hypot((x - X) / RX, (y - Y) / RY);
      return d > 0.56 ? 0.12 + 1.05 * (d - 0.56) : 0.12;
    }
  );
  f.lay((c) => ((c.lineWidth = 7), oval(0.93)(c), c.stroke(), oval(0.56)(c), c.stroke()), {
    h: 0.08,
    w: 3.5,
    art: true,
    ink: "fill",
  });
  // the steps that catch the gold: three ridges round the side the water leaves by
  for (const r of [0.65, 0.74, 0.83])
    f.lay(
      (c) => (
        (c.lineWidth = 12),
        c.beginPath(),
        c.ellipse(X, Y, RX * r, RY * r, 0, 1.05, 3.5),
        c.stroke()
      ),
      { h: 0.22, w: 6, art: true, ink: "fill" }
    );
  // the water that carries the sand: from the floor, over the lip in one thin sheet, and down
  const fall = (q, t) => {
    // q: across it, from -1 to 1. t: 0 on the floor, 0.55 at the lip, 1 in the river
    const a = A + q * (0.62 - 0.3 * Math.min(1, t / 0.55));
    if (t < 0.55) return lip(0.34 + 0.68 * (t / 0.55), a);
    const v = (t - 0.55) / 0.45,
      [x, y] = lip(1.02, a);
    return [x + (S[0] - q * 78 - x) * (1 - (1 - v) ** 2.2), y + (S[1] - y) * v ** 1.35];
  };
  const sheet = [
    ...mo_line(24, (t) => fall(-1, 0.55 + 0.45 * t)),
    ...mo_line(24, (t) => fall(1 - 2 * t, 1)),
    ...mo_line(24, (t) => fall(1, 1 - 0.45 * t)),
    ...mo_line(24, (t) => fall(1 - 2 * t, 0.55)),
  ];
  rw_on(f, 0.34, 0.12, 22, (c) => ga_fill(c, sheet), { inkW: 2.4 });
  f.lay(
    (c) => {
      for (let k = 0; k <= 12; k++) {
        const q = -0.88 + (k / 12) * 1.76,
          a = 0.5 + 0.05 * ((k * 5) % 3),
          b = 0.97 - 0.1 * ((k * 7) % 4) * 0.5;
        stroke(
          c,
          4,
          mo_line(40, (t) => fall(q, a + (b - a) * t))
        );
      }
    },
    { h: 0.09, w: 2, art: true, ink: "fill" }
  );
  // the sand: grains and nothing else, thick on the floor's low side, thinner as they go
  for (const [count, lo, hi, h, wide] of [
    [1500, 2.4, 4.6, 0.09, 1],
    [420, 4, 7, 0.15, 1.12],
  ])
    f.lay(
      (c) => {
        inField(c);
        for (let k = 0; k < count; k++) {
          const t = Math.pow(rnd(), 1.5),
            q = (rnd() + rnd() + rnd() - 1.5) * 1.1 * wide * (t < 0.5 ? 1.5 - t : 1);
          rw_dot(c, ...fall(q, t), ran(lo, hi));
        }
      },
      { h, w: 5, art: true, ink: "fill" }
    );
  // the splash
  rw_ln(
    f,
    0.14,
    7,
    (c) => {
      for (const [r, w] of [
        [104, 8],
        [150, 7],
        [204, 6],
      ])
        ((c.lineWidth = w),
          c.beginPath(),
          c.ellipse(S[0], S[1] + 6, r, r * 0.34, 0, 0, 7),
          c.stroke());
    },
    { h: 0.18 }
  );
  f.lay(
    (c) => {
      for (const [x, y, r] of [
        [160, 962, 9],
        [138, 922, 6],
        [180, 926, 6],
        [410, 958, 9],
        [438, 916, 6],
        [394, 920, 6],
      ])
        rw_dot(c, x, y, r);
    },
    { h: 0.24, w: 8, art: true, ink: "edge" }
  );
  // what stays
  const stays = [
    [650, 416, 122, 0.35],
    [796, 566, 68, -0.5],
    [462, 262, 70, 0.9],
  ];
  for (const [x, y, r, turn] of stays) mo_nugget(f, x, y, r, turn, 0.4, rank === 4);
}
Object.assign(SKILLS, {
  mo_tray: { skill: "rw-notes-example", art: mo_tray, c: [520, 326], start: [520, 326] },
  mo_book: { skill: "rw-notes-presenting-a-study", art: mo_book, c: [440, 490], start: [440, 490] },
  mo_pan: { skill: "rw-notes-writing-for-a-goal", art: mo_pan, c: [634, 398], start: [634, 398] },
});
