// Cards: Standard English Conventions (ten) and Algebra (nine).
const ga_in = (d) => (c) => {
  inField(c);
  d(c);
};
/** a smooth curve through the points (Catmull-Rom), as a list of points */
const ga_curve = (ps, closed = false, n = 12) => {
  const L = ps.length,
    at = (i) => (closed ? ps[(i + L) % L] : ps[Math.max(0, Math.min(L - 1, i))]),
    out = [];
  for (let i = 0; i < (closed ? L : L - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = 0; j < n; j++) {
      const t = j / n,
        q = (k) =>
          0.5 *
          (2 * b[k] +
            (c[k] - a[k]) * t +
            (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
            (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([q(0), q(1)]);
    }
  }
  if (!closed) out.push(ps[L - 1]);
  return out;
};
const ga_fill = (c, ps) => {
  poly(c, ps);
  c.fill();
};
/** a comma: a ball and its tail. r is the ball's radius */
const ga_commaPath = (c, x, y, r) => {
  const p = (a, b) => [x + a * r, y + b * r];
  c.beginPath();
  c.moveTo(...p(0.24, 0.97));
  c.arc(x, y, r, Math.atan2(0.97, 0.24), Math.atan2(-0.1, 1), false);
  c.bezierCurveTo(...p(1.3, 0.95), ...p(0.62, 1.8), ...p(-0.66, 2.16));
  c.bezierCurveTo(...p(-0.06, 1.76), ...p(0.22, 1.4), ...p(0.24, 0.97));
  c.closePath();
};
const ga_comma = (x, y, r) => (c) => {
  ga_commaPath(c, x, y, r);
  c.fill();
};
/** a tapering ribbon along points; w(u) its width */
const ga_ribbon = (ps, w) => {
  const n = ps.length,
    L = [],
    R = [];
  ps.forEach(([x, y], i) => {
    const a = ps[Math.max(0, i - 1)],
      b = ps[Math.min(n - 1, i + 1)],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      nx = -(b[1] - a[1]) / d,
      ny = (b[0] - a[0]) / d,
      h = w(i / (n - 1)) / 2;
    L.push([x + nx * h, y + ny * h]);
    R.push([x - nx * h, y - ny * h]);
  });
  return [...L, ...R.reverse()];
};
/** a line of mathematics, centred: strings, or [over, under] for a fraction */
const ga_math = (f, parts, x, y, s, o = {}) =>
  f.lay(
    (c) => {
      const F = (z) => {
        c.font = `400 ${z}px Stix`;
        c.lineWidth = z * 0.026;
      };
      const w = parts.map((p) => {
        if (Array.isArray(p)) {
          F(s * 0.7);
          return Math.max(...p.map((t) => c.measureText(t).width)) + s * 0.2;
        }
        F(s);
        return c.measureText(p).width;
      });
      let X = x - w.reduce((a, b) => a + b, 0) / 2;
      parts.forEach((p, i) => {
        if (Array.isArray(p)) {
          F(s * 0.7);
          c.textAlign = "center";
          const m = X + w[i] / 2;
          for (const [t, d] of [
            [p[0], -0.38],
            [p[1], 0.34],
          ]) {
            c.fillText(t, m, y + d * s);
            c.strokeText(t, m, y + d * s);
          }
          stroke(c, s * 0.06, [
            [m - w[i] * 0.42, y - s * 0.25],
            [m + w[i] * 0.42, y - s * 0.25],
          ]);
        } else {
          F(s);
          c.textAlign = "left";
          c.fillText(p, X, y);
          c.strokeText(p, X, y);
        }
        X += w[i];
      });
    },
    { h: 0.34, w: 5, ink: "fill", art: true, ...o }
  );
const ga_rect =
  (x, y, w, h, r = 4) =>
  (c) => {
    inField(c);
    rr(c, x, y, w, h, r);
    c.fill();
  };
const ga_grass = (f, x0, x1, y0, y1, n, lo = 14, hi = 34) =>
  f.lay(
    ga_in((c) => {
      for (let i = 0; i < n; i++) {
        const x = ran(x0, x1),
          y = ran(y0, y1);
        stroke(c, 4, [
          [x, y],
          [x + ran(-7, 7), y - ran(lo, hi)],
        ]);
      }
    }),
    { h: 0.13, w: 2.4, art: true, ink: "fill" }
  );

/** a pine that keeps inside the window */
const ga_pine = (f, x, y, h, base) => {
  const w = h * 0.25 + 10;
  pine(f, Math.min(948 - w, Math.max(92 + w, x)), Math.min(1080, y), h, base);
};

/* ---- Linking clauses: two whole cars, and the one coupling that may join them ---- */
function ga_link(f) {
  seed = 13;
  const Y = 884,
    E = 214; // the rail's top; half the gap between the cars
  hills(f, [
    [
      [
        [60, 560],
        [170, 520],
        [300, 470],
        [380, 420],
        [440, 452],
        [530, 350],
        [600, 420],
        [680, 396],
        [780, 500],
        [980, 540],
      ],
      0,
      [
        [
          [380, 420],
          [372, 480],
          [400, 540],
        ],
        [
          [530, 350],
          [518, 430],
          [548, 500],
          [530, 560],
        ],
        [
          [680, 396],
          [672, 470],
          [700, 530],
        ],
      ],
    ],
    [
      [
        [60, 760],
        [360, 700],
        [540, 716],
        [760, 694],
        [980, 744],
      ],
      0.05,
      null,
    ],
  ]);
  // the bed of the line: stones, sleepers' ends, rail
  f.lay(
    ga_in((c) =>
      ga_fill(c, [
        [60, Y + 40],
        [980, Y + 40],
        [980, 1130],
        [60, 1130],
      ])
    ),
    { h: 0.1, w: 14, mode: "over", base: 0.1, art: true }
  );
  f.lay(
    ga_in((c) => {
      for (let r = 0; r < 6; r++)
        for (let x = 70 + (r % 2) * 18; x < 980; x += 38) {
          const X = x + ran(-5, 5),
            Z = Y + 62 + r * 31 + ran(-4, 4),
            s = ran(13, 18);
          ga_fill(
            c,
            range(6).map((i) => {
              const a = (i / 6) * PI2 + ran(-0.25, 0.25);
              return [X + s * 1.12 * Math.cos(a), Z + s * 0.82 * Math.sin(a)];
            })
          );
        }
    }),
    { h: 0.15, w: 9, art: true, ink: "edge", inkW: 1.4 }
  );
  f.lay(
    ga_in((c) => {
      for (let x = 74; x < 980; x += 74) {
        rr(c, x, Y + 26, 44, 26, 3);
        c.fill();
      }
    }),
    EDGE(0.3, 0.14, 7)
  );
  f.lay(ga_rect(60, Y, 920, 13), {
    h: 0.24,
    w: 6,
    mode: "over",
    base: 0.44,
    art: true,
    ink: "fill",
  });
  f.lay(ga_rect(60, Y + 18, 920, 9), { h: 0.12, w: 4, mode: "over", base: 0.36, art: true });
  for (const s of [-1, 1]) {
    const m = (x) => 520 + s * x,
      R = (x, y, w, h, r = 4) => ga_rect(s > 0 ? m(x) : m(x + w), y, w, h, r);
    // under the floor: the truck, its wheels, its springs
    f.lay(R(E + 20, 742, 420, 52, 6), EDGE(0.12, 0.14, 8));
    for (const x of [E + 98, E + 288]) {
      f.lay(
        ga_in((c) => {
          c.beginPath();
          c.arc(m(x), Y - 80, 80, 0, 7);
          c.fill();
        }),
        EDGE(0.34, 0.2, 12)
      );
      f.lay(
        ga_in((c) => {
          c.beginPath();
          c.arc(m(x), Y - 80, 60, 0, 7);
          c.arc(m(x), Y - 80, 23, 7, 0, true);
          c.fill("evenodd");
        }),
        { h: 0.14, w: 6, mode: "cut" }
      );
      f.lay(
        ga_in((c) => {
          for (let i = 0; i < 8; i++) {
            const a = (i * PI2) / 8 + 0.2;
            stroke(c, 11, [
              [m(x), Y - 80],
              [m(x) + 60 * Math.cos(a), Y - 80 + 60 * Math.sin(a)],
            ]);
          }
        }),
        { h: 0.16, w: 5.5, art: true }
      );
      f.lay(
        ga_in((c) => {
          c.lineWidth = 9;
          c.beginPath();
          c.arc(m(x), Y - 80, 71, 0, 7);
          c.stroke();
          c.beginPath();
          c.arc(m(x), Y - 80, 15, 0, 7);
          c.fill();
        }),
        { h: 0.14, w: 5, art: true, ink: "fill" }
      );
    }
    // the car: sill, body, letter board, windows, roof
    f.lay(R(E - 6, 690, 460, 56, 5), EDGE(0.5, 0.2, 10));
    f.lay(
      (c) => {
        inField(c);
        for (let x = E + 22; x < E + 440; x += 38) {
          c.beginPath();
          c.arc(m(x), 718, 7, 0, 7);
          c.fill();
        }
      },
      { h: 0.12, w: 7, art: true }
    );
    f.lay(R(E + 6, 282, 440, 412, 6), EDGE(0.42, 0.18, 12));
    f.lay(
      ga_in((c) => {
        for (let x = E + 40; x < E + 440; x += 24)
          stroke(c, 4, [
            [m(x), 566],
            [m(x), 680],
          ]);
        stroke(c, 5, [
          [m(E + 14), 552],
          [m(E + 440), 552],
        ]);
      }),
      { h: 0.07, w: 2.2, mode: "cut", eng: true }
    );
    f.lay(
      ga_in((c) => {
        for (const x of [E + 34, E + 146, E + 258]) {
          rr(c, s > 0 ? m(x) : m(x + 88), 366, 88, 162, 12);
          c.fill();
        }
      }),
      { h: 0.2, w: 7, mode: "cut", eng: true, ink: "edge" }
    );
    f.lay(
      ga_in((c) => {
        c.font = "640 58px Hanken";
        c.textAlign = "center";
        c.fillText("clause", m(E + 114), 343);
      }),
      { h: 0.16, w: 5, art: true, ink: "fill" }
    );
    f.lay(
      ga_in((c) => {
        c.beginPath();
        c.moveTo(m(E - 14), 286);
        c.bezierCurveTo(m(E - 10), 236, m(E + 40), 206, m(E + 130), 200);
        c.lineTo(m(E + 460), 200);
        c.lineTo(m(E + 460), 286);
        c.closePath();
        c.fill();
      }),
      EDGE(0.52, 0.24, 34)
    );
    f.lay(
      ga_in((c) =>
        stroke(c, 5, [
          [m(E + 10), 268],
          [m(E + 460), 268],
        ])
      ),
      { h: 0.08, w: 2.5, mode: "cut", eng: true }
    );
    for (const x of [E + 124, E + 226]) f.lay(R(x, 168, 54, 36, 7), EDGE(0.4, 0.2, 11));
    // the drawbar and its eye
    f.lay(R(E - 58, 694, 80, 50, 6), EDGE(0.56, 0.2, 14));
  }
  // a slack chain below, for safety
  const ch = range(23).map((i) => {
    const u = i / 22;
    return [306 + 428 * u, 764 + 84 * (1 - (2 * u - 1) ** 2)];
  });
  f.lay(
    (c) => {
      ch.forEach(([x, y], i) => {
        const q = ch[Math.min(22, i + 1)],
          p = ch[Math.max(0, i - 1)];
        c.save();
        c.translate(x, y);
        c.rotate(Math.atan2(q[1] - p[1], q[0] - p[0]));
        c.lineWidth = 6;
        c.beginPath();
        if (i % 2) {
          c.moveTo(-12, 0);
          c.lineTo(12, 0);
        } else c.ellipse(0, 0, 15, 9, 0, 0, 7);
        c.stroke();
        c.restore();
      });
    },
    { h: 0.24, w: 3.2, mode: "over", base: 0.34, art: true, ink: "fill" }
  );
  // the coupling itself: the comma and its conjunction, cast in one link
  const cap = (g) => (c) => {
    rr(c, 520 - 212 + g, 719 - 92 + g, 424 - 2 * g, 184 - 2 * g, 92 - g);
    c.fill();
  };
  f.lay(cap(0), { h: 0.34, w: 22, mode: "over", base: 0.62, art: true, ink: "edge" });
  f.lay(cap(20), { h: 0.16, w: 9, mode: "cut", eng: true, ink: "edge" });
  f.lay(
    (c) => {
      for (const x of [345, 695]) {
        c.beginPath();
        c.arc(x, 719, 30, 0, 7);
        c.fill();
      }
    },
    { h: 0.3, w: 24, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.font = "660 108px Hanken";
      c.textAlign = "center";
      c.letterSpacing = "-1px";
      c.fillText("and", 554, 751);
    },
    { h: 0.34, w: 8, art: true, ink: "fill" }
  );
  f.lay(ga_comma(418, 735, 22), { h: 0.34, w: 10, art: true, ink: "fill" });
}

/* ---- Nonessential elements: lift the loop out from between its commas, and the road still runs straight through ---- */
function ga_noness(f) {
  seed = 19;
  const X = 316,
    Y = 587,
    HW = 66,
    A = 384,
    B = 296,
    dx = 116;
  const loop = (t, o = 0) => {
    const p = [X + A * Math.cos(t), Y + B * Math.sin(t)],
      n = [Math.cos(t) / A, Math.sin(t) / B],
      l = Math.hypot(...n);
    return [p[0] + (n[0] / l) * o, p[1] + (n[1] / l) * o];
  };
  const T = Math.acos((HW + 18) / A),
    ring = (g = 0) => [
      ...range(81).map((i) => loop(-T + (2 * T * i) / 80, HW + g)),
      ...range(81).map((i) => loop(T - (2 * T * i) / 80, -HW - g)),
    ];
  // the ground: soft contours, with the loop's empty bed cut in it
  f.lay(
    ga_in((c) => {
      c.fillRect(60, 60, 940, 1060);
    }),
    { h: 0.02, w: 4, mode: "over", base: 0.06, art: true }
  );
  f.lay(
    ga_in((c) => {
      ga_fill(c, ring(4));
    }),
    { h: 0.16, w: 9, mode: "cut", eng: true, ink: "edge" }
  );
  f.lay(
    ga_in((c) => {
      poly(c, ring(0));
      c.clip();
      for (let k = -30; k < 60; k++)
        stroke(c, 3, [
          [k * 26, 200],
          [k * 26 + 800, 1000],
        ]);
    }),
    { h: 0.05, w: 1.8, mode: "cut", eng: true }
  );
  // the road: kerbs and courses of paving, top to bottom without a break
  const stones = (c, L, at) => {
    let r = 0;
    for (let s = 0; s < L - 8; r++) {
      const h = 46,
        cut = r % 2 ? [-1, -0.36, 0.3, 1] : [-1, -0.02, 1];
      for (let i = 0; i < cut.length - 1; i++) {
        const q = [
          [s, cut[i]],
          [s, cut[i + 1]],
          [s + h, cut[i + 1]],
          [s + h, cut[i]],
        ].map(([a, b], k) =>
          at(Math.min(L, a + (k < 2 ? 3 : -3)), b * (HW - 12) + (k === 1 || k === 2 ? -3 : 3))
        );
        ga_fill(c, q);
      }
      s += h;
    }
  };
  f.lay(
    ga_in((c) => c.fillRect(X - HW, 60, 2 * HW, 1060)),
    { h: 0.12, w: 6, mode: "over", base: 0.2, art: true }
  );
  f.lay(
    ga_in((c) => stones(c, 1060, (s, o) => [X + o, 66 + s])),
    { h: 0.17, w: 9, art: true, ink: "edge", inkW: 1.4 }
  );
  f.lay(
    ga_in((c) => {
      for (const s of [-1, 1])
        stroke(c, 15, [
          [X + s * HW, 40],
          [X + s * HW, 1130],
        ]);
    }),
    { h: 0.24, w: 7.5, mode: "over", base: 0.36, art: true, ink: "fill" }
  );
  // the loop, the same paving, lifted and drawn aside
  const pts = range(401).map((i) => -T + (2 * T * i) / 400),
    acc = [0];
  for (let i = 1; i <= 400; i++) {
    const a = loop(pts[i - 1]),
      b = loop(pts[i]);
    acc.push(acc[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1]));
  }
  const tOf = (s) => {
    let i = 1;
    while (i < 400 && acc[i] < s) i++;
    return pts[i - 1] + ((pts[i] - pts[i - 1]) * (s - acc[i - 1])) / (acc[i] - acc[i - 1] || 1);
  };
  const mv = (d) =>
    ga_in((c) => {
      c.translate(dx, -26);
      d(c);
    });
  f.lay(
    mv((c) => ga_fill(c, ring(6))),
    { h: 0.3, w: 14, mode: "over", base: 0.5, art: true, ink: "edge" }
  );
  f.lay(
    mv((c) => stones(c, acc[400], (s, o) => loop(tOf(s), o))),
    { h: 0.17, w: 9, art: true, ink: "edge", inkW: 1.4 }
  );
  f.lay(
    mv((c) => {
      for (const s of [-1, 1])
        stroke(
          c,
          13,
          pts.filter((_, i) => i % 5 === 0).map((t) => loop(t, s * HW))
        );
    }),
    { h: 0.16, w: 6.5, art: true, ink: "fill" }
  );
  // the trees it went round, and a few by the road
  ga_pine(f, 540, 650, 220, 0.1);
  ga_pine(f, 462, 690, 150, 0.12);
  ga_pine(f, 610, 706, 150, 0.14);
  for (const [x, y, h] of [
    [162, 300, 170],
    [156, 500, 130],
    [166, 780, 190],
    [150, 1040, 160],
    [880, 1064, 180],
    [786, 1080, 120],
    [690, 1084, 90],
    [890, 226, 130],
  ])
    ga_pine(f, x, y, h, 0.1);
  // the pair of commas
  for (const y of [Y - B, Y + B])
    f.lay(ga_comma(X + HW + 66, y - 24, 48), {
      h: 0.44,
      w: 32,
      mode: "over",
      base: 0.66,
      art: true,
      ink: "fill",
    });
}

/* ---- Colons and dashes: the curtain parts, and the mark says: here it is ---- */
function ga_colon(f) {
  const inner = (y) => {
    const u = (y - 82) / 1010;
    return y < 660
      ? 372 - 216 * ((y - 82) / 578) ** 2.1
      : 156 + 132 * (1 - Math.exp(-(y - 660) / 130)) + 0 * u;
  }; // how far each curtain reaches
  // the boards, running back to one point
  f.lay(
    ga_in((c) => c.fillRect(60, 902, 940, 220)),
    { h: 0.04, w: 4, mode: "over", base: 0.08, art: true }
  );
  f.lay(
    ga_in((c) => {
      c.beginPath();
      c.rect(60, 904, 940, 220);
      c.clip();
      for (let i = -14; i <= 14; i++)
        stroke(c, 5, [
          [520 + i * 30, 902],
          [520 + i * 84, 1110],
        ]);
    }),
    { h: 0.09, w: 2.6, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(
    ga_in((c) =>
      stroke(c, 9, [
        [60, 902],
        [990, 902],
      ])
    ),
    { h: 0.14, w: 4.5, art: true, ink: "fill" }
  );
  // the mark: two balls, and below them the dash, a bar on the stage
  f.lay(
    (c) => {
      for (const y of [398, 642]) {
        c.beginPath();
        c.arc(520, y, 100, 0, 7);
        c.fill();
      }
    },
    { h: 0.8, w: 100, mode: "over", base: 0.1, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      rr(c, 316, 818, 408, 54, 10);
      c.fill();
    },
    { h: 0.34, w: 20, mode: "over", base: 0.3, art: true, ink: "fill" }
  );
  for (const s of [-1, 1]) {
    const m = (x) => (s < 0 ? x : 1040 - x),
      n = 7;
    for (let k = 0; k < n; k++) {
      const e = (y, q) => {
        const w = inner(y) - 60;
        return 60 + w * q + 5 * Math.sin(y / 70 + k * 2) * Math.sin(Math.PI * q);
      };
      const ys = range(52).map((i) => 82 + i * 20);
      f.lay(
        ga_in((c) => {
          ga_fill(c, [
            ...ys.map((y) => [m(e(y, k / n)), y]),
            ...ys
              .slice()
              .reverse()
              .map((y) => [m(e(y, (k + 1.12) / n)), y]),
          ]);
        }),
        {
          h: 0.26,
          w: 17,
          mode: "over",
          base: 0.34 + 0.05 * (k % 2) + 0.012 * k,
          art: true,
          ink: "edge",
          inkW: 2,
        }
      );
    }
    f.lay(
      ga_in((c) => {
        for (let k = 0; k < n; k++)
          for (const [a, b] of [
            [0.3, 330],
            [0.62, 250],
          ]) {
            const g = (y) => [m(60 + (inner(y) - 60) * ((k + a) / n)), y];
            stroke(
              c,
              3.4,
              range(12).map((i) => g(660 - (b * i) / 11))
            );
            stroke(
              c,
              3.4,
              range(12).map((i) => g(690 + (b * 0.9 * i) / 11))
            );
          }
      }),
      { h: 0.06, w: 2, mode: "cut" }
    );
    f.lay(
      ga_in((c) =>
        ga_fill(
          c,
          ga_ribbon(
            ga_curve(
              [
                [60, 604],
                [110, 650],
                [166, 666],
                [182, 640],
              ].map(([x, y]) => [m(x), y])
            ),
            () => 44
          )
        )
      ),
      EDGE(0.72, 0.2, 18)
    );
    f.lay(
      ga_in((c) =>
        stroke(
          c,
          5,
          ga_curve(
            [
              [60, 604],
              [110, 650],
              [166, 666],
              [182, 640],
            ].map(([x, y]) => [m(x), y])
          )
        )
      ),
      { h: 0.1, w: 2.5, mode: "cut", eng: true }
    );
    // its tassel
    f.lay(
      ga_in((c) => {
        c.beginPath();
        c.arc(m(178), 676, 19, 0, 7);
        c.fill();
      }),
      EDGE(0.8, 0.2, 18)
    );
    f.lay(
      ga_in((c) =>
        ga_fill(c, [
          [m(164), 694],
          [m(192), 694],
          [m(204), 786],
          [m(152), 786],
        ])
      ),
      EDGE(0.74, 0.18, 12)
    );
    f.lay(
      ga_in((c) => {
        for (let i = 0; i < 6; i++)
          stroke(c, 3, [
            [m(167 + i * 4.4), 702],
            [m(157 + i * 8.6), 784],
          ]);
      }),
      { h: 0.08, w: 1.8, mode: "cut" }
    );
  }
  // the swags across the top, with their fringe
  const nS = 4,
    w = 940 / nS;
  for (let i = 0; i < nS; i++) {
    const x0 = 50 + i * w,
      dip = (u, d) => 70 + d * (1 - (2 * u - 1) ** 2);
    f.lay(
      ga_in((c) => {
        for (let j = 0; j <= 20; j++) {
          const u = j / 20,
            x = x0 + w * u,
            y = 82 + 118 * (1 - (2 * u - 1) ** 2) ** 0.8 + 18;
          stroke(c, 7, [
            [x, y - 6],
            [x, y + 34],
          ]);
        }
      }),
      { h: 0.16, w: 3.6, mode: "over", base: 0.6, art: true, ink: "fill" }
    );
    for (let r = 4; r >= 0; r--)
      f.lay(
        ga_in((c) => {
          const g = 26 + r * 26;
          ga_fill(c, [
            [x0, 60],
            ...range(25).map((j) => {
              const u = j / 24;
              return [x0 + w * u, dip(u, g) + 14];
            }),
            [x0 + w, 60],
          ]);
        }),
        {
          h: 0.2,
          w: 15,
          mode: "over",
          base: 0.66 + 0.03 * (4 - r),
          art: true,
          ink: "edge",
          inkW: 2,
        }
      );
  }
}

/* ---- Items in a series: three alike, evenly spaced, a comma after each but the last ---- */
function ga_bird(f, X, Y, s, base) {
  const P = (ps) => ps.map(([x, y]) => [X + x * s, Y + y * s]),
    at = (d) => (c) => {
      c.save();
      c.translate(X, Y);
      c.scale(s, s);
      d(c);
      c.restore();
    };
  for (const [a, b] of [
    [-96, 232],
    [-40, 236],
  ])
    f.lay(
      ga_in((c) =>
        ga_fill(
          c,
          ga_ribbon(
            P(
              ga_curve([
                [-44, -20],
                [-52, 70],
                [(-60 + a) / 2, 150],
                [a, b],
              ])
            ),
            (u) => s * (34 * (1 - u) ** 0.8 + 3)
          )
        )
      ),
      EDGE(base, 0.16, 9)
    );
  f.lay(
    ga_in((c) =>
      ga_fill(
        c,
        P([
          [66, -262],
          [112, -246],
          [64, -236],
        ])
      )
    ),
    EDGE(base + 0.06, 0.18, 9)
  );
  f.lay(
    ga_in((c) =>
      ga_fill(
        c,
        P(
          ga_curve(
            [
              [70, -252],
              [54, -286],
              [20, -300],
              [-14, -286],
              [-34, -240],
              [-56, -170],
              [-70, -90],
              [-66, -14],
              [-46, 14],
              [-12, 6],
              [30, -30],
              [62, -88],
              [76, -150],
              [72, -206],
            ],
            true
          )
        )
      )
    ),
    { h: 0.44, w: 52 * s, mode: "over", base, art: true, ink: "edge" }
  );
  f.lay(
    ga_in((c) => {
      ga_fill(
        c,
        P(
          ga_curve(
            [
              [72, -240],
              [46, -236],
              [26, -212],
              [42, -192],
              [74, -194],
            ],
            true
          )
        )
      );
    }),
    { h: 0.09, w: 6, mode: "cut", eng: true, ink: "edge" }
  ); // its throat
  f.lay(
    at((c) => {
      c.beginPath();
      c.arc(38, -262, 8.5, 0, 7);
      c.fill();
    }),
    { h: 0.2, w: 8, art: true, ink: "fill" }
  );
  // the folded wing: shoulder, then the long feathers
  const wing = [
    [14, -218],
    [-22, -222],
    [-52, -170],
    [-74, -90],
    [-84, 0],
    [-88, 112],
    [-60, 60],
    [-30, -10],
    [10, -80],
    [30, -150],
  ];
  f.lay(
    ga_in((c) => ga_fill(c, P(ga_curve(wing, true)))),
    { h: 0.26, w: 22 * s, mode: "over", base: base + 0.34, art: true, ink: "edge" }
  );
  f.lay(
    ga_in((c) => {
      poly(c, P(ga_curve(wing, true)));
      c.clip();
      for (let i = 0; i < 6; i++)
        stroke(
          c,
          4,
          P(
            ga_curve([
              [28 - i * 15, -140 + i * 5],
              [2 - i * 12, -60 + i * 4],
              [-46 - i * 6, 20 + i * 8],
              [-84, 104],
            ])
          )
        );
      for (let r = 0; r < 3; r++)
        stroke(
          c,
          4,
          P(
            ga_curve([
              [-60 - r * 6, -170 + r * 26],
              [-30, -150 + r * 26],
              [0, -164 + r * 28],
              [34, -156 + r * 30],
            ])
          )
        );
    }),
    { h: 0.09, w: 2.4, mode: "cut", eng: true }
  );
  f.lay(
    ga_in((c) => {
      for (const x of [4, 34])
        for (const d of [-8, 0, 8])
          stroke(
            c,
            7 * s,
            P([
              [x, -26],
              [x + d * 0.4, -8],
              [x + d, 8],
            ])
          );
    }),
    { h: 0.2, w: 4, mode: "over", base: base + 0.42, art: true, ink: "fill" }
  );
}
function ga_series(f) {
  seed = 29;
  const Y = 566,
    XS = [212, 512, 812];
  hills(f, [
    [
      [
        [60, 900],
        [180, 852],
        [330, 800],
        [430, 846],
        [560, 782],
        [700, 850],
        [820, 812],
        [980, 872],
      ],
      0,
      [
        [
          [330, 800],
          [322, 850],
          [350, 900],
        ],
        [
          [560, 782],
          [550, 840],
          [580, 896],
        ],
        [
          [820, 812],
          [812, 860],
        ],
      ],
    ],
    [
      [
        [60, 986],
        [280, 940],
        [520, 968],
        [760, 934],
        [980, 972],
      ],
      0.08,
      null,
    ],
  ]);
  for (const [x, y, h] of [
    [120, 1004, 130],
    [180, 1030, 170],
    [262, 1040, 120],
    [716, 1010, 120],
    [800, 1046, 180],
    [884, 1034, 140],
    [940, 1060, 170],
  ])
    ga_pine(f, x, y, h, 0.14);
  ga_grass(f, 84, 956, 1056, 1096, 90);
  // the wires; the birds' own is the thick one
  f.lay(
    ga_in((c) => {
      for (const y of [182, 226])
        stroke(c, 7, [
          [50, y],
          [1000, y],
        ]);
    }),
    { h: 0.16, w: 3.5, mode: "over", base: 0.04, art: true, ink: "fill" }
  );
  XS.forEach((x) => ga_bird(f, x, Y, 1.06, 0.14));
  f.lay(
    ga_in((c) =>
      stroke(c, 15, [
        [50, Y + 6],
        [1000, Y + 6],
      ])
    ),
    { h: 0.3, w: 7.5, mode: "over", base: 0.42, art: true, ink: "fill" }
  );
  f.lay(
    ga_in((c) => {
      XS.forEach((x) => {
        for (const o of [4, 36])
          for (const d of [-9, 0, 9])
            stroke(c, 7.5, [
              [x + o + d, Y - 6],
              [x + o + d, Y + 15],
            ]);
      });
    }),
    { h: 0.16, w: 3.8, mode: "over", base: 0.72, art: true }
  );
  // the commas, hung from the wire like its insulators
  for (const x of [356, 656]) {
    f.lay(
      (c) => {
        rr(c, x - 13, Y - 12, 26, 58, 7);
        c.fill();
      },
      EDGE(0.6, 0.2, 11)
    );
    f.lay(
      (c) => {
        rr(c, x - 38, Y + 40, 76, 20, 8);
        c.fill();
      },
      EDGE(0.56, 0.2, 9)
    );
    f.lay(ga_comma(x + 4, Y + 106, 47), {
      h: 0.46,
      w: 34,
      mode: "over",
      base: 0.5,
      art: true,
      ink: "fill",
    });
  }
}

/* ---- Unnecessary punctuation: the stream runs clear once the stone is out ---- */
function ga_unnec(f) {
  seed = 37;
  const H = 640,
    u = (y) => (y - H) / (1100 - H),
    cx0 = (y) =>
      510 + 128 * Math.sin(8.4 * Math.max(0, u(y)) ** 0.62 + 0.5) * (1 - 0.8 * Math.min(1, u(y))),
    hw = (y) => 22 + 310 * Math.max(0, u(y)) ** 1.1;
  hills(f, [
    [
      [
        [60, 520],
        [170, 470],
        [260, 420],
        [330, 470],
        [430, 520],
        [610, 540],
        [700, 470],
        [790, 400],
        [860, 452],
        [980, 500],
      ],
      0,
      [
        [
          [260, 420],
          [250, 480],
          [278, 540],
        ],
        [
          [790, 400],
          [780, 470],
          [812, 530],
        ],
      ],
    ],
    [
      [
        [60, 620],
        [260, 590],
        [520, 622],
        [760, 588],
        [980, 612],
      ],
      0.06,
      null,
    ],
  ]);
  f.lay(
    ga_in((c) => c.fillRect(60, H, 940, 480)),
    { h: 0.06, w: 5, mode: "over", base: 0.16, art: true }
  );
  const ys = range(48).map((i) => H + (i * 470) / 47);
  f.lay(
    ga_in((c) =>
      ga_fill(c, [
        ...ys.map((y) => [cx0(y) - hw(y), y]),
        ...ys
          .slice()
          .reverse()
          .map((y) => [cx0(y) + hw(y), y]),
      ])
    ),
    { h: 0.02, w: 5, mode: "over", base: 0.02 }
  );
  f.lay(
    ga_in((c) => {
      for (const s of [-1, 1])
        stroke(
          c,
          8,
          ys.map((y) => [cx0(y) + s * hw(y), y])
        );
    }),
    { h: 0.24, w: 6, mode: "over", base: 0.16, art: true, ink: "fill" }
  );
  // the water, every line running through
  f.lay(
    ga_in((c) => {
      for (let k = 0, y = H + 14; y < 1090; k++, y += 9 + 34 * u(y)) {
        const L = 26 + 120 * u(y),
          w = hw(y) - 10 - 12 * u(y),
          g = L * 0.42;
        let x = cx0(y) - w + ran(0, L * 0.6);
        while (x + L < cx0(y) + w) {
          stroke(
            c,
            3 + 4.4 * u(y),
            range(20).map((i) => [
              x + (L * i) / 19,
              y - Math.abs(Math.sin((i / 19) * Math.PI * 2)) * (2.5 + 9 * u(y)),
            ])
          );
          x += L + g * ran(0.7, 1.3);
        }
      }
    }),
    { h: 0.14, w: 3.4, art: true, ink: "fill" }
  );
  // where it lay: the rings it left
  const RX = 505,
    RY = 872;
  f.lay(
    (c) => {
      c.beginPath();
      c.ellipse(RX, RY, 206, 60, 0, 0, 7);
      c.fill();
    },
    { h: 0.03, w: 10, mode: "over", base: 0.03, art: true }
  );
  f.lay(
    (c) => {
      for (const [r, w] of [
        [46, 10],
        [108, 10],
        [174, 9],
      ]) {
        c.lineWidth = w;
        c.beginPath();
        c.ellipse(RX, RY, r, r * 0.28, 0, 0, 7);
        c.stroke();
      }
    },
    { h: 0.18, w: 4.5, art: true, ink: "fill" }
  );
  // banks: stones, rushes, trees
  for (const [s, v, d, r0] of [
    [-1, 0.3, 0.9, 25],
    [-1, 0.36, 2.2, 17],
    [1, 0.24, 1, 20],
    [1, 0.52, 0.8, 38],
    [1, 0.6, 2.0, 24],
    [-1, 0.74, 0.7, 44],
  ]) {
    const y = H + v * 440,
      x = cx0(y) + s * (hw(y) + r0 * d),
      P = range(8).map((i) => {
        const a = (i / 8) * PI2;
        return [
          x + r0 * ran(1.1, 1.5) * Math.cos(a),
          y + r0 * ran(0.62, 0.95) * Math.sin(a) * (Math.sin(a) > 0 ? 0.6 : 1),
        ];
      });
    f.lay(
      ga_in((c) => ga_fill(c, P)),
      { h: 0.26, w: r0 * 0.7, shape: "bevel", mode: "over", base: 0.24, art: true, ink: "edge" }
    );
  }
  ga_grass(f, 90, 300, 960, 1086, 50, 16, 44);
  ga_grass(f, 850, 950, 960, 1000, 20, 16, 40);
  for (const [x, y, h] of [
    [150, 700, 200],
    [226, 690, 140],
    [120, 860, 250],
    [330, 676, 96],
    [890, 700, 210],
    [812, 688, 140],
    [924, 880, 240],
    [716, 674, 90],
  ])
    ga_pine(f, x, y, h, 0.24);
  // the stone, lifted clear, and what still drips from it
  const X = 505,
    Y = 296,
    R = 136;
  f.lay(ga_comma(X, Y, R), { h: 0.72, w: 88, mode: "over", base: 0.24, art: true, ink: "fill" });
  f.lay(
    (c) => {
      ga_commaPath(c, X, Y, R - 6);
      c.clip();
      for (const q of [
        [
          [-110, -40],
          [-60, -62],
          [-34, -30],
          [10, -44],
        ],
        [
          [40, -120],
          [58, -80],
          [96, -62],
        ],
        [
          [60, 60],
          [88, 96],
          [70, 150],
        ],
        [
          [-80, 50],
          [-40, 74],
          [-30, 112],
        ],
      ])
        stroke(
          c,
          4,
          q.map(([x, y]) => [X + x, Y + y])
        );
      for (let i = 0; i < 46; i++) {
        c.beginPath();
        c.arc(X + ran(-130, 130), Y + ran(-130, 220), ran(2, 4), 0, 7);
        c.fill();
      }
    },
    { h: 0.09, w: 2.6, mode: "cut" }
  );
  f.lay(
    (c) => {
      for (const [x, y, r] of [
        [430, 628, 13],
        [452, 706, 11],
        [500, 660, 12],
        [548, 720, 13],
        [520, 790, 12],
        [474, 800, 9],
        [566, 640, 9],
      ]) {
        c.beginPath();
        c.moveTo(x, y - r * 2.6);
        c.bezierCurveTo(x + r * 0.5, y - r * 1.2, x + r, y - r * 0.7, x + r, y);
        c.arc(x, y, r, 0, Math.PI);
        c.bezierCurveTo(x - r, y - r * 0.7, x - r * 0.5, y - r * 1.2, x, y - r * 2.6);
        c.fill();
      }
    },
    { h: 0.3, w: 11, mode: "over", base: 0.26, art: true, ink: "fill" }
  );
}

/* ---- Pronoun-antecedent agreement: the water gives back the tree, the whole tree, and nothing else ---- */
function ga_pron(f) {
  const Y = 596; // the water's edge
  f.lay(
    ga_in((c) => c.fillRect(60, Y, 940, 520)),
    { h: 0.02, w: 4, mode: "over", base: 0.02, art: true }
  );
  const side = (flip) => {
    seed = 41;
    const k = flip ? 0.62 : 1,
      T = (d) =>
        ga_in((c) => {
          if (flip) {
            c.translate(0, 2 * Y);
            c.scale(1, -1);
          }
          d(c);
        }),
      O = (base, h, w, o = {}) => ({
        h: h * k,
        w,
        mode: "over",
        base: base * k,
        art: true,
        ink: "edge",
        ...o,
      });
    f.lay(
      T((c) =>
        ga_fill(c, [
          [60, Y],
          [60, 540],
          [150, 512],
          [232, 530],
          [330, 498],
          [430, 536],
          [600, 540],
          [720, 502],
          [800, 526],
          [890, 494],
          [980, 524],
          [980, Y],
        ])
      ),
      O(0.02, 0.1, 26, { shape: "bevel" })
    );
    f.lay(
      T((c) =>
        ga_fill(c, [
          [250, Y],
          [300, 578],
          [400, 562],
          [520, 556],
          [650, 562],
          [742, 578],
          [792, Y],
        ])
      ),
      O(0.14, 0.2, 18)
    );
    // trunk and limbs
    const limb = (ps, a, b) =>
      f.lay(
        T((c) =>
          ga_fill(
            c,
            ga_ribbon(ga_curve(ps), (u) => a + (b - a) * u)
          )
        ),
        O(0.24, 0.28, a / 2.2)
      );
    limb(
      [
        [520, 420],
        [560, 340],
        [640, 290],
      ],
      34,
      14
    );
    limb(
      [
        [514, 430],
        [470, 350],
        [396, 312],
      ],
      36,
      14
    );
    limb(
      [
        [518, 440],
        [516, 330],
        [530, 220],
      ],
      36,
      14
    );
    limb(
      [
        [540, 390],
        [620, 372],
        [690, 372],
      ],
      22,
      10
    );
    limb(
      [
        [500, 400],
        [420, 388],
        [350, 390],
      ],
      22,
      10
    );
    f.lay(
      T((c) => {
        c.beginPath();
        c.moveTo(446, 580);
        c.bezierCurveTo(484, 556, 490, 500, 492, 420);
        c.lineTo(544, 420);
        c.bezierCurveTo(546, 500, 556, 556, 604, 580);
        c.bezierCurveTo(566, 574, 540, 584, 520, 582);
        c.bezierCurveTo(494, 588, 470, 574, 446, 580);
        c.fill();
      }),
      O(0.28, 0.32, 28)
    );
    f.lay(
      T((c) => {
        for (const x of [-16, -5, 6, 17])
          stroke(
            c,
            3.6,
            ga_curve([
              [519 + x * 1.9, 566],
              [519 + x * 1.2, 520],
              [519 + x, 470],
              [519 + x * 1.1, 430],
            ])
          );
      }),
      { h: 0.08 * k, w: 2, mode: "cut" }
    );
    // the crown: leaf masses, far ones first
    const M = [
      [520, 176, 78],
      [430, 206, 70],
      [612, 204, 72],
      [350, 268, 70],
      [694, 262, 72],
      [300, 340, 62],
      [742, 338, 64],
      [520, 262, 84],
      [430, 300, 76],
      [612, 296, 78],
      [364, 372, 60],
      [682, 370, 62],
      [268, 410, 50],
      [776, 408, 52],
      [404, 430, 48],
      [640, 430, 48],
      [556, 354, 56],
      [470, 364, 54],
    ];
    M.forEach(([x, y, r], i) => {
      const n = 11,
        a0 = ran(0, 1);
      f.lay(
        T((c) => {
          c.beginPath();
          for (let j = 0; j < n; j++) {
            const a = a0 + (j / n) * PI2;
            c.moveTo(x, y);
            c.arc(x + r * 0.76 * Math.cos(a), y + r * 0.66 * Math.sin(a), r * 0.3, 0, 7);
          }
          c.arc(x, y, r * 0.8, 0, 7);
          c.fill();
        }),
        O(0.36 + 0.02 * (i % 5) + (i > 6 ? 0.1 : 0), 0.34, r * 0.8)
      );
      f.lay(
        T((c) => {
          for (let j = 0; j < 9; j++) {
            const a = ran(0, PI2),
              q = r * ran(0.1, 0.72),
              X = x + q * Math.cos(a),
              Z = y + q * 0.86 * Math.sin(a);
            c.lineWidth = 3.6;
            c.beginPath();
            c.arc(X, Z, r * 0.17, 0.15 * Math.PI, 0.95 * Math.PI);
            c.stroke();
          }
        }),
        { h: 0.09 * k, w: 2, mode: "cut", eng: true }
      );
    });
  };
  side(false);
  side(true);
  // the skin of the water: level lines, a little further apart as they come nearer
  f.lay(
    ga_in((c) => {
      seed = 43;
      for (let k = 0, y = Y + 16; y < 1090; k++, y += 13 + k * 1.15) {
        let x = 60 + ran(0, 60);
        while (x < 980) {
          const L = ran(90, 260);
          stroke(c, 3.4 + k * 0.13, [
            [x, y],
            [x + L, y],
          ]);
          x += L + ran(16, 60);
        }
      }
    }),
    { h: 0.13, w: 2.8, mode: "cut" }
  );
  f.lay(
    ga_in((c) =>
      stroke(c, 9, [
        [50, Y],
        [1000, Y],
      ])
    ),
    { h: 0.24, w: 4.5, mode: "over", base: 0.3, art: true, ink: "fill" }
  );
  for (const [x, w] of [
    [150, 120],
    [880, 130],
    [250, 70],
    [800, 60],
  ])
    f.lay(
      ga_in((c) => {
        for (let i = 0; i < 3; i++)
          stroke(c, 5, [
            [x - w / 2 + i * 14, 960 + i * 26],
            [x + w / 2 - i * 14, 960 + i * 26],
          ]);
      }),
      { h: 0.12, w: 2.6, art: true, ink: "fill" }
    );
  for (const [t, y, w] of [
    ["tree", 164, 186],
    ["it", 2 * Y - 164, 118],
  ]) {
    f.lay(
      (c) => {
        rr(c, 104, y - 54, w, 108, 16);
        c.fill();
      },
      EDGE(0.16, 0.16, 12)
    );
    label(f, t, 104 + w / 2, y + 24, 92);
  }
}
Object.assign(SKILLS, {
  ga_link: {
    name: "Linking clauses",
    domain: "Standard English Conventions",
    art: ga_link,
    c: [520, 719],
    start: [90, 890],
  },
  ga_noness: {
    name: "Nonessential elements",
    domain: "Standard English Conventions",
    art: ga_noness,
    c: [316, 587],
    start: [250, 1084],
  },
  ga_colon: {
    name: "Colons and dashes",
    domain: "Standard English Conventions",
    art: ga_colon,
    c: [520, 542],
    start: [520, 416],
  },
  ga_series: {
    name: "Items in a series",
    domain: "Standard English Conventions",
    art: ga_series,
    c: [512, 572],
    start: [90, 572],
  },
  ga_unnec: {
    name: "Unnecessary punctuation",
    domain: "Standard English Conventions",
    art: ga_unnec,
    c: [505, 310],
    start: [505, 300],
  },
  ga_pron: {
    name: "Pronoun-antecedent agreement",
    domain: "Standard English Conventions",
    art: ga_pron,
    c: [520, 596],
    start: [90, 596],
  },
});

/* ---- Verb forms: one root, and the forms that grow from it ---- */
function ga_forms(f) {
  seed = 47;
  const G = 818,
    B = [520, 936];
  hills(f, [
    [
      [
        [60, 720],
        [220, 664],
        [420, 704],
        [600, 650],
        [780, 696],
        [980, 660],
      ],
      0,
      null,
    ],
  ]);
  // the earth, cut open
  f.lay(
    ga_in((c) =>
      ga_fill(c, [
        [60, G + 8],
        ...ga_curve([
          [60, G],
          [200, G - 8],
          [380, G + 4],
          [560, G - 10],
          [760, G + 4],
          [980, G - 6],
        ]),
        [980, 1130],
        [60, 1130],
      ])
    ),
    { h: 0.12, w: 12, mode: "over", base: 0.14, art: true, ink: "edge", inkW: 3.4 }
  );
  f.lay(
    ga_in((c) => {
      for (let i = 0; i < 150; i++) {
        const x = ran(84, 956),
          y = ran(G + 34, 1090);
        if (Math.hypot((x - B[0]) / 1.5, y - B[1]) < 112) continue;
        c.beginPath();
        c.ellipse(x, y, ran(3, 9), ran(2, 5), ran(-0.6, 0.6), 0, 7);
        c.fill();
      }
      for (let r = 0; r < 4; r++)
        for (const s of [-1, 1])
          stroke(
            c,
            4,
            ga_curve(range(6).map((i) => [520 + s * (190 + i * 60), G + 60 + r * 56 + ran(-8, 8)]))
          );
    }),
    { h: 0.07, w: 2.4, mode: "cut" }
  );
  // the roots, then the bulb with the verb on it
  for (const [d, l, w] of [
    [-250, 128, 13],
    [-150, 146, 14],
    [-60, 150, 13],
    [40, 152, 14],
    [140, 146, 13],
    [260, 124, 13],
  ])
    f.lay(
      ga_in((c) =>
        ga_fill(
          c,
          ga_ribbon(
            ga_curve([
              [520 + d * 0.16, 1010],
              [520 + d * 0.42, 1010 + l * 0.3],
              [520 + d * 0.62, 1010 + l * 0.42],
              [520 + d, 960 + l],
            ]),
            (u) => w * (1 - u) + 3
          )
        )
      ),
      { h: 0.24, w: 6, mode: "over", base: 0.24, art: true, ink: "fill" }
    );
  const stem = (ps, a, b) => {
    f.lay(
      (c) =>
        ga_fill(
          c,
          ga_ribbon(ga_curve(ps), (u) => a + (b - a) * u)
        ),
      { h: 0.3, w: a / 2, mode: "over", base: 0.34, art: true, ink: "fill" }
    );
  };
  const leaf = (x, y, tx, ty, k, w, base) => {
    const P = ga_curve([
      [x, y],
      [x + (tx - x) * 0.3 + k, y + (ty - y) * 0.55],
      [tx, ty],
    ]);
    f.lay(
      (c) =>
        ga_fill(
          c,
          ga_ribbon(P, (u) => w * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.07)) ** 0.8 + 1)
        ),
      { h: 0.24, w: w * 0.45, mode: "over", base, art: true, ink: "edge" }
    );
    f.lay(
      (c) => {
        stroke(c, 4, P);
        for (const s of [-0.24, 0.24])
          stroke(
            c,
            2.6,
            P.slice(2, -3).map(([a, b], i, L) => [
              a + s * w * Math.sin((Math.PI * i) / L.length),
              b,
            ])
          );
      },
      { h: 0.07, w: 2, mode: "cut", eng: true }
    );
  };
  leaf(212, G - 6, 128, 640, -26, 44, 0.3);
  leaf(226, G - 6, 304, 660, 30, 40, 0.3);
  leaf(506, G - 6, 392, 560, -40, 62, 0.3);
  leaf(532, G - 6, 636, 600, 44, 58, 0.3);
  leaf(806, G - 6, 700, 500, -44, 72, 0.3);
  leaf(832, G - 6, 926, 540, 46, 66, 0.3);
  stem(
    [
      [506, 880],
      [420, 856],
      [262, 850],
      [220, 800],
      [216, 640],
    ],
    20,
    14
  );
  stem(
    [
      [520, 880],
      [520, 700],
      [520, 470],
    ],
    24,
    17
  );
  stem(
    [
      [534, 880],
      [620, 856],
      [770, 850],
      [816, 780],
      [812, 600],
      [806, 424],
    ],
    26,
    19
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(520, 838);
      c.bezierCurveTo(536, 868, 660, 878, 662, 952);
      c.bezierCurveTo(662, 1016, 580, 1034, 520, 1034);
      c.bezierCurveTo(460, 1034, 378, 1016, 378, 952);
      c.bezierCurveTo(380, 878, 504, 868, 520, 838);
      c.fill();
    },
    { h: 0.5, w: 62, mode: "over", base: 0.34, art: true, ink: "edge", inkW: 3.6 }
  );
  f.lay(
    (c) => {
      for (const s of [-1, 1])
        for (const k of [0.72, 0.9])
          stroke(
            c,
            3.4,
            ga_curve([
              [520 + s * 8, 852],
              [520 + s * 70 * k, 884],
              [520 + s * 134 * k, 944],
              [520 + s * 90 * k, 1010],
              [520 + s * 30, 1030],
            ])
          );
    },
    { h: 0.06, w: 2, mode: "cut" }
  );
  f.lay(
    (c) => {
      c.font = "400 104px Stix";
      c.lineWidth = 3;
      c.textAlign = "center";
      c.fillText("grow", 518, 976);
      c.strokeText("grow", 518, 976);
    },
    { h: 0.3, w: 6, art: true, ink: "fill" }
  );
  // a shoot, a bud, a tulip in full flower
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(216, 556);
      c.bezierCurveTo(244, 590, 244, 634, 222, 660);
      c.lineTo(210, 660);
      c.bezierCurveTo(188, 634, 188, 590, 216, 556);
      c.fill();
    },
    EDGE(0.46, 0.3, 24)
  );
  f.lay(
    (c) =>
      stroke(
        c,
        4,
        ga_curve([
          [216, 572],
          [224, 610],
          [217, 652],
        ])
      ),
    { h: 0.07, w: 2, mode: "cut", eng: true }
  );
  const petal = (x, y, w, h, a, base, ink = "edge") => {
    const T = (d) => (c) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      d(c);
      c.restore();
    };
    f.lay(
      T((c) => {
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(-w * 0.9, -h * 0.12, -w * 0.72, -h * 0.72, 0, -h);
        c.bezierCurveTo(w * 0.72, -h * 0.72, w * 0.9, -h * 0.12, 0, 0);
        c.fill();
      }),
      { h: 0.34, w: w * 0.6, mode: "over", base, art: true, ink }
    );
    f.lay(
      T((c) => {
        for (const q of [-0.26, -0.1, 0.1, 0.26])
          stroke(
            c,
            3,
            ga_curve([
              [q * w * 0.4, -h * 0.1],
              [q * w * 1.5, -h * 0.5],
              [q * w * 0.7, -h * 0.84],
            ])
          );
      }),
      { h: 0.06, w: 1.7, mode: "cut", eng: true }
    );
  };
  petal(520, 486, 74, 172, -0.13, 0.36);
  petal(520, 486, 74, 172, 0.13, 0.4);
  petal(520, 490, 70, 164, 0, 0.5);
  petal(806, 438, 96, 214, -0.52, 0.32);
  petal(806, 438, 96, 214, 0.52, 0.32);
  petal(806, 438, 100, 236, 0, 0.36);
  petal(806, 442, 104, 206, -0.3, 0.48);
  petal(806, 442, 104, 206, 0.3, 0.52);
  for (const [t, x, y, w] of [
    ["to grow", 214, 498, 224],
    ["growing", 512, 262, 246],
    ["grown", 806, 160, 204],
  ]) {
    f.lay(
      (c) => {
        rr(c, x - w / 2, y - 60, w, 88, 16);
        c.fill();
      },
      EDGE(0.14, 0.15, 11)
    );
    label(f, t, x, y + 4, 68);
  }
}

/* ---- Verb tense: the sand above is still to come, the sand below has already fallen, and one grain is now ---- */
function ga_tense(f) {
  seed = 53;
  const X = 520,
    N = 640,
    R = 356,
    RY = 500; // the neck stands on the horizon, where the present is
  hills(f, [
    [
      [
        [60, 660],
        [170, 640],
        [330, 650],
        [520, 640],
        [710, 650],
        [870, 640],
        [980, 656],
      ],
      0.02,
      null,
    ],
  ]);
  f.lay(
    ga_in((c) => {
      for (let k = 0; k < 13; k++) {
        const y = 676 + k * 14 + k * k * 1.5;
        stroke(c, 4, ga_curve(range(9).map((i) => [60 + i * 118, y + 5 * Math.sin(i * 1.4 + k)])));
      }
    }),
    { h: 0.07, w: 2.4, mode: "cut", eng: true }
  );
  // one sun, from its rising to its setting
  f.lay(
    ga_in((c) => {
      c.setLineDash([3, 17]);
      c.lineWidth = 6;
      c.beginPath();
      c.ellipse(X, N, R, RY, 0, Math.PI, 0);
      c.stroke();
    }),
    { h: 0.16, w: 3, art: true, ink: "fill" }
  );
  const clipSky = (d) =>
    ga_in((c) => {
      c.beginPath();
      c.rect(60, 60, 940, N - 60 + 8);
      c.clip();
      d(c);
    });
  for (let i = 0; i < 7; i++) {
    const a = Math.PI - (i * Math.PI) / 6,
      x = X + R * Math.cos(a),
      y = N - RY * Math.sin(a),
      low = i === 0 || i === 6,
      r = low ? 60 : 30;
    f.lay(
      clipSky((c) => {
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }),
      { h: 0.4, w: r, mode: "over", base: 0.1, art: true, ink: low ? "fill" : "edge", inkW: 3.4 }
    );
    f.lay(
      clipSky((c) => {
        const n = 24;
        for (let k = 0; k < n; k++) {
          const q = (k * PI2) / n + 0.13,
            l = low ? (k % 2 ? 24 : 40) : k % 2 ? 7 : 14;
          stroke(c, low ? 7 : 5, [
            [x + (r + 11) * Math.cos(q), y + (r + 11) * Math.sin(q)],
            [x + (r + 11 + l) * Math.cos(q), y + (r + 11 + l) * Math.sin(q)],
          ]);
        }
      }),
      { h: 0.18, w: 3.5, art: true, ink: "fill" }
    );
  }
  // the glass: half its width at each height
  const TOP = 302,
    BOT = 1012,
    half = (y) => {
      const u = Math.min(1, Math.abs(y - N) / (N - TOP)),
        v = Math.min(1, Math.abs(y - N) / 376);
      const q = y < N ? u : v;
      return (
        9 +
        158 * Math.sin(Math.min(1, q * 1.3) * Math.PI * 0.5) ** 1.5 -
        26 * Math.max(0, q - 0.8) * 1.2
      );
    };
  const Y0 = TOP + 20,
    Y1 = BOT - 20,
    ys = (a, b, n = 50) => range(n + 1).map((i) => a + ((b - a) * i) / n),
    body = (a, b, g = 0) => {
      const L = ys(a, b);
      return [
        ...L.map((y) => [X - half(y) + g, y]),
        ...L.slice()
          .reverse()
          .map((y) => [X + half(y) - g, y]),
      ];
    };
  f.lay((c) => ga_fill(c, body(Y0, Y1)), { h: 0.12, w: 40, mode: "over", base: 0.2, art: true });
  // the sand: a hollow where it sinks, a heap where it lands
  const s0 = 404,
    s1 = 846;
  f.lay(
    (c) => {
      const L = ys(s0, N, 40);
      ga_fill(c, [
        ...L.map((y) => [X - half(y) + 13, y]),
        ...L.slice()
          .reverse()
          .map((y) => [X + half(y) - 13, y]),
        ...ga_curve([
          [X + half(s0) - 13, s0],
          [X + 70, s0 + 12],
          [X, s0 + 38],
          [X - 70, s0 + 12],
          [X - half(s0) + 13, s0],
        ]),
      ]);
    },
    { h: 0.28, w: 30, mode: "over", base: 0.3, art: true, ink: "edge", inkW: 3 }
  );
  f.lay(
    (c) => {
      const L = ys(s1 + 74, Y1 - 4, 20),
        h = half(s1 + 74) - 13;
      ga_fill(c, [
        ...ga_curve([
          [X - h, s1 + 74],
          [X - 70, s1 + 34],
          [X, s1],
          [X + 70, s1 + 34],
          [X + h, s1 + 74],
        ]),
        ...L.map((y) => [X + half(y) - 13, y]),
        ...L.slice()
          .reverse()
          .map((y) => [X - half(y) + 13, y]),
      ]);
    },
    { h: 0.3, w: 30, mode: "over", base: 0.3, art: true, ink: "edge", inkW: 3 }
  );
  f.lay(
    (c) => {
      stroke(c, 7, [
        [X, N - 6],
        [X, s1 + 6],
      ]);
    },
    { h: 0.26, w: 3.5, mode: "over", base: 0.36, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      for (let i = 0; i < 520; i++) {
        const up = i % 2,
          y = up ? ran(s0 + 40, N - 40) : ran(s1 + 84, Y1 - 12),
          h = half(y) - 24;
        if (h < 6) continue;
        const x = X + ran(-h, h);
        if (!up && Math.abs(x - X) < 84 && y > 912 && y < 984) continue;
        if (up && Math.abs(x - X) < 104 && y > 446 && y < 514) continue;
        c.beginPath();
        c.arc(x, y, ran(1.8, 3.6), 0, 7);
        c.fill();
      }
    },
    { h: 0.1, w: 2.6, art: true }
  );
  f.lay(
    (c) => {
      for (const s of [-1, 1])
        stroke(
          c,
          13,
          ys(Y0, Y1, 80).map((y) => [X + s * half(y), y])
        );
    },
    { h: 0.34, w: 6.5, mode: "over", base: 0.36, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      for (const [a, b] of [
        [338, 392],
        [740, 806],
      ])
        stroke(
          c,
          8,
          ys(a, b, 14).map((y) => [X - half(y) + 32, y])
        );
    },
    { h: 0.12, w: 4, art: true, ink: "fill" }
  ); // light on the glass
  // its frame
  for (const s of [-1, 1]) {
    const px = X + s * 206;
    f.lay(
      (c) => {
        const w = (y) => {
          const u = (y - TOP) / (BOT - TOP);
          return 10 + 7 * Math.abs(Math.sin(u * Math.PI * 3)) + (Math.abs(u - 0.5) < 0.035 ? 8 : 0);
        };
        const L = ys(TOP, BOT, 90);
        ga_fill(c, [
          ...L.map((y) => [px - w(y), y]),
          ...L.slice()
            .reverse()
            .map((y) => [px + w(y), y]),
        ]);
      },
      { h: 0.34, w: 15, mode: "over", base: 0.44, art: true, ink: "edge" }
    );
  }
  for (const [y, h, w] of [
    [TOP - 40, 24, 500],
    [TOP - 16, 26, 458],
    [BOT - 12, 26, 458],
    [BOT + 14, 30, 500],
  ])
    f.lay(
      (c) => {
        rr(c, X - w / 2, y, w, h, 9);
        c.fill();
      },
      EDGE(0.56, 0.24, 13)
    );
  const T = (t, x, y, s) =>
    f.lay(
      (c) => {
        c.font = `400 ${s}px Stix`;
        c.lineWidth = 2.6;
        c.textAlign = "center";
        c.fillText(t, x, y);
        c.strokeText(t, x, y);
      },
      { h: 0.3, w: 5, art: true, ink: "fill" }
    );
  T("will be", X, 500, 68);
  T("is", X + 74, N + 22, 84);
  T("was", X, 974, 82);
}

/* ---- Subject-modifier placement: the light, the bird, and the shadow that must fall from its own feet ---- */
function ga_modif(f) {
  seed = 59;
  const S = [392, 172],
    yh = 612,
    H = yh - S[1],
    yF = 706,
    F = 566; // the sun, the horizon, the line the bird stands on
  const shade = ([x, y]) => {
    const h = yF - y,
      t = H / (H - h);
    return [S[0] + (x - S[0]) * t, yh + (yF - yh) * t];
  }; // the true shadow of an upright figure on level ground
  hills(f, [
    [
      [
        [60, 572],
        [170, 546],
        [300, 566],
        [440, 552],
        [620, 574],
        [760, 536],
        [880, 562],
        [980, 540],
      ],
      0.02,
      null,
    ],
  ]);
  f.lay(
    ga_in((c) => c.fillRect(60, yh, 940, 520)),
    { h: 0.05, w: 5, mode: "over", base: 0.1, art: true }
  );
  f.lay(
    ga_in((c) =>
      stroke(c, 7, [
        [50, yh],
        [1000, yh],
      ])
    ),
    { h: 0.16, w: 3.5, art: true, ink: "fill" }
  );
  // sun
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(...S, 62, 0, 7);
      c.fill();
    },
    { h: 0.5, w: 62, mode: "over", base: 0.12, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 7;
      c.beginPath();
      c.arc(...S, 80, 0, 7);
      c.stroke();
    },
    { h: 0.2, w: 3.5, art: true, ink: "fill" }
  );
  // the heron, facing left, in outline; every point of it is cast on the ground
  const body = ga_curve(
      [
        [470, 520],
        [506, 500],
        [556, 506],
        [610, 530],
        [664, 566],
        [712, 600],
        [650, 606],
        [596, 612],
        [540, 604],
        [498, 574],
      ],
      true
    ),
    neck = ga_ribbon(
      ga_curve([
        [520, 560],
        [476, 548],
        [462, 510],
        [494, 474],
        [500, 436],
        [478, 414],
      ]),
      (u) => 46 - 26 * u
    ),
    head = ga_curve(
      [
        [500, 424],
        [492, 398],
        [466, 392],
        [438, 402],
        [430, 414],
        [450, 424],
        [478, 432],
      ],
      true
    ),
    beak = [
      [442, 400],
      [340, 424],
      [442, 420],
    ],
    crest = ga_ribbon(
      ga_curve([
        [486, 402],
        [524, 398],
        [560, 420],
      ]),
      (u) => 9 * (1 - u) + 2
    );
  const legs = [
      ga_ribbon(
        [
          [556, 596],
          [566, 650],
          [558, yF],
        ],
        () => 11
      ),
      ga_ribbon(
        [
          [590, 600],
          [612, 644],
          [604, yF],
        ],
        () => 11
      ),
    ],
    parts = [body, neck, head, beak, crest, ...legs];
  const fine = (ps) =>
    ps.flatMap((p, i) => {
      const q = ps[(i + 1) % ps.length],
        n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 8));
      return range(n).map((j) => [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]);
    });
  const cast = parts.map((p) => fine(p.map(([x, y]) => [x, Math.min(y, yF)])).map(shade));
  f.lay(
    ga_in((c) => cast.forEach((p) => ga_fill(c, p))),
    { h: 0.14, w: 6, mode: "cut", eng: true, ink: "edge", inkW: 3 }
  );
  f.lay(
    ga_in((c) => {
      c.beginPath();
      cast.forEach((p) => {
        p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
      });
      c.clip();
      for (let y = 700; y < 1090; y += 12)
        stroke(c, 4, [
          [60, y],
          [990, y],
        ]);
    }),
    { h: 0.1, w: 2, mode: "cut", eng: true }
  );
  // wet sand round it
  f.lay(
    ga_in((c) => {
      for (let k = 0; k < 13; k++) {
        const y = 630 + k * 12 + k * k * 2.1;
        for (let q = 0; q < 5; q++) {
          const x = ran(60, 900),
            L = ran(50, 150),
            P = range(12).map((i) => [x + (L * i) / 11, y + 3 * Math.sin(i * 1.1 + k)]);
          if (P.some((p) => p[0] > 225 && p[0] < 850 && p[1] > 700 && p[1] < 965)) continue;
          stroke(c, 3 + k * 0.25, P);
        }
      }
    }),
    { h: 0.12, w: 2.6, art: true, ink: "fill" }
  );
  // two rays, from the light past the bird to the edge of its shadow
  const head0 = [466, 392],
    tip = [340, 424];
  for (const p of [head0, tip]) {
    const q = shade(p),
      d = Math.hypot(q[0] - S[0], q[1] - S[1]),
      a = [S[0] + ((q[0] - S[0]) * 98) / d, S[1] + ((q[1] - S[1]) * 98) / d];
    f.lay(
      (c) => {
        c.setLineDash([20, 17]);
        stroke(c, 7, [a, q]);
      },
      { h: 0.22, w: 3.5, mode: "over", base: 0.24, art: true, ink: "fill" }
    );
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(...q, 13, 0, 7);
        c.fill();
      },
      { h: 0.3, w: 12, mode: "over", base: 0.16, art: true, ink: "fill" }
    );
  }
  // the bird itself
  legs.forEach((p) =>
    f.lay((c) => ga_fill(c, p), {
      h: 0.22,
      w: 5.5,
      mode: "over",
      base: 0.34,
      art: true,
      ink: "fill",
    })
  );
  f.lay(
    (c) => {
      for (const x of [558, 604])
        for (const d of [-26, 6, 24])
          stroke(c, 7, [
            [x, yF - 2],
            [x + d, yF + 9],
          ]);
    },
    { h: 0.2, w: 3.5, mode: "over", base: 0.32, art: true, ink: "fill" }
  );
  f.lay((c) => ga_fill(c, crest), {
    h: 0.16,
    w: 4,
    mode: "over",
    base: 0.4,
    art: true,
    ink: "fill",
  });
  f.lay((c) => ga_fill(c, beak), {
    h: 0.2,
    w: 7,
    mode: "over",
    base: 0.42,
    art: true,
    ink: "fill",
  });
  f.lay((c) => ga_fill(c, body), {
    h: 0.42,
    w: 44,
    mode: "over",
    base: 0.34,
    art: true,
    ink: "edge",
    inkW: 3,
  });
  f.lay((c) => ga_fill(c, neck), {
    h: 0.3,
    w: 19,
    mode: "over",
    base: 0.46,
    art: true,
    ink: "edge",
  });
  f.lay((c) => ga_fill(c, head), {
    h: 0.3,
    w: 17,
    mode: "over",
    base: 0.5,
    art: true,
    ink: "edge",
  });
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(464, 408, 5.5, 0, 7);
      c.fill();
    },
    { h: 0.18, w: 5, mode: "cut", eng: true }
  );
  const wing = ga_curve(
    [
      [520, 526],
      [566, 524],
      [622, 550],
      [676, 584],
      [730, 616],
      [660, 612],
      [600, 600],
      [548, 572],
    ],
    true
  );
  f.lay((c) => ga_fill(c, wing), {
    h: 0.22,
    w: 24,
    mode: "over",
    base: 0.66,
    art: true,
    ink: "edge",
  });
  f.lay(
    (c) => {
      poly(c, wing);
      c.clip();
      for (let i = 0; i < 5; i++)
        stroke(
          c,
          3.6,
          ga_curve([
            [540 + i * 12, 520 + i * 6],
            [600, 556 + i * 9 - 8],
            [730, 616 + i * 3 - 6],
          ])
        );
    },
    { h: 0.08, w: 2, mode: "cut", eng: true }
  );
  ga_grass(f, 90, 250, 626, 660, 40, 24, 60);
  ga_grass(f, 800, 950, 626, 668, 40, 24, 64);
}

/* ---- Plurals and possessives: many bees, and one bee's own hive, with the apostrophe for its door ---- */
function ga_bee(f, X, Y, s, a, base) {
  const T = (d) =>
      ga_in((c) => {
        c.translate(X, Y);
        c.rotate(a);
        c.scale(s, s);
        d(c);
      }),
    E =
      (x, y, rx, ry, r = 0) =>
      (c) => {
        c.beginPath();
        c.ellipse(x, y, rx, ry, r, 0, 7);
        c.fill();
      };
  for (const q of [-1, 1]) {
    f.lay(T(E(-26, q * 44, 48, 19, q * -0.95 + Math.PI)), {
      h: 0.12,
      w: 12 * s,
      mode: "over",
      base,
      art: true,
      ink: "edge",
      inkW: 2,
    });
    f.lay(T(E(8, q * 54, 60, 22, q * -1.2 + Math.PI)), {
      h: 0.14,
      w: 14 * s,
      mode: "over",
      base: base + 0.04,
      art: true,
      ink: "edge",
      inkW: 2.4,
    });
    f.lay(
      T((c) => {
        stroke(c, 2.6, [
          [4, q * 14],
          [-8, q * 96],
        ]);
        stroke(c, 2.4, [
          [4, q * 30],
          [18, q * 84],
        ]);
      }),
      { h: 0.06, w: 1.5, mode: "cut", eng: true }
    );
  }
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(-92, 0);
      c.bezierCurveTo(-74, -32, -30, -38, -8, -14);
      c.lineTo(-8, 14);
      c.bezierCurveTo(-30, 38, -74, 32, -92, 0);
      c.fill();
    }),
    { h: 0.34, w: 26 * s, mode: "over", base: base + 0.12, art: true, ink: "edge" }
  );
  f.lay(
    T((c) => {
      for (const x of [-70, -50, -30]) {
        c.lineWidth = 9;
        c.beginPath();
        c.moveTo(x, -34);
        c.quadraticCurveTo(x - 9, 0, x, 34);
        c.stroke();
      }
    }),
    {
      h: 0.12,
      w: 4 * s,
      mode: "cut",
      eng: true,
      clip: (c) => {
        c.save();
        c.translate(X, Y);
        c.rotate(a);
        c.scale(s, s);
        c.beginPath();
        c.ellipse(-48, 0, 42, 29, 0, 0, 7);
        c.restore();
        c.clip();
      },
    }
  );
  f.lay(T(E(10, 0, 23, 21)), {
    h: 0.3,
    w: 20 * s,
    mode: "over",
    base: base + 0.2,
    art: true,
    ink: "fill",
  });
  f.lay(T(E(42, 0, 15, 17)), {
    h: 0.24,
    w: 15 * s,
    mode: "over",
    base: base + 0.18,
    art: true,
    ink: "edge",
  });
  f.lay(
    T((c) => {
      for (const q of [-1, 1])
        stroke(
          c,
          4.5,
          ga_curve([
            [52, q * 7],
            [68, q * 16],
            [84, q * 15],
          ])
        );
    }),
    { h: 0.18, w: 2.4, mode: "over", base: base + 0.14, art: true, ink: "fill" }
  );
}
function ga_poss(f) {
  seed = 61;
  const X = 520,
    T = 262,
    B = 902,
    half = (y) => {
      const u = Math.min(1, Math.max(0, (y - T) / (B - T)));
      return (
        306 * Math.sqrt(1 - (1 - u) ** 2.3) ** 1.06 * (1 - 0.05 * Math.max(0, u - 0.8) * 5) + 8
      );
    };
  // the comb behind everything
  const S = 62;
  f.lay(
    ga_in((c) => {
      for (let r = 0; r < 13; r++)
        for (let q = 0; q < 10; q++) {
          const x = 60 + q * S * 1.732 + (r % 2) * S * 0.866,
            y = 70 + r * S * 1.5;
          ga_fill(
            c,
            range(6).map((i) => [
              x + (S - 6) * Math.sin((i * Math.PI) / 3),
              y + (S - 6) * Math.cos((i * Math.PI) / 3),
            ])
          );
        }
    }),
    { h: 0.12, w: 12, shape: "bevel", mode: "cut", eng: true, ink: "edge", inkW: 1.4 }
  );
  // the stand
  f.lay(ga_rect(150, 900, 740, 38, 8), EDGE(0.4, 0.2, 12));
  f.lay(
    (c) => {
      c.lineWidth = 3;
      for (let i = 0; i < 3; i++)
        stroke(c, 3, [
          [166, 910 + i * 9],
          [874, 910 + i * 9],
        ]);
    },
    { h: 0.05, w: 1.6, mode: "cut" }
  );
  f.lay(ga_rect(196, 938, 648, 112, 10), EDGE(0.34, 0.16, 12));
  for (const x of [210, 780]) f.lay(ga_rect(x, 1046, 50, 70, 4), EDGE(0.24, 0.16, 12));
  // the hive: rope of straw, coil on coil
  const n = 13,
    h = (B - T) / n;
  for (let k = n - 1; k >= 0; k--) {
    const y0 = T + k * h,
      a = half(y0 + h * 0.5) + 8,
      m = y0 + h / 2;
    f.lay(
      (c) => {
        rr(c, X - a, y0 - 1, 2 * a, h + 2, h / 2);
        c.fill();
      },
      { h: 0.34, w: h / 2, mode: "over", base: 0.3 + 0.012 * k, art: true, ink: "edge", inkW: 2 }
    );
    f.lay(
      (c) => {
        rr(c, X - a, y0, 2 * a, h, h / 2);
        c.clip();
        const st = 27;
        for (let x = X - a - 30 + (k % 2) * 13; x < X + a + 30; x += st)
          stroke(
            c,
            3.6,
            ga_curve([
              [x - 9, y0],
              [x + 1, m],
              [x + 13, y0 + h],
            ])
          );
      },
      { h: 0.08, w: 2, mode: "cut", eng: true }
    );
  }
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, T - 14, 24, 0, 7);
      c.fill();
    },
    EDGE(0.44, 0.3, 24)
  );
  // the door
  const dx = 526,
    dy = 690,
    R = 74;
  f.lay(
    (c) => {
      ga_commaPath(c, dx, dy, R);
      c.lineWidth = 46;
      c.stroke();
      c.fill();
    },
    { h: 0.2, w: 16, mode: "over", base: 0.72, art: true, ink: "edge", inkW: 3 }
  );
  f.lay(
    (c) => {
      ga_commaPath(c, dx, dy, R);
      c.fill();
    },
    { h: 0.5, w: 13, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.font = "660 78px Hanken";
      c.textAlign = "center";
      c.fillText("the bee’s hive", X, 1020);
    },
    { h: 0.3, w: 6, art: true, ink: "fill" }
  );
  ga_bee(f, 262, 700, 1.36, 0.06, 0.8);
  for (const [x, y, s, a] of [
    [190, 200, 1.06, 0.5],
    [366, 168, 0.86, 1.0],
    [846, 190, 1.1, 2.5],
    [172, 432, 0.9, 0.2],
    [884, 440, 0.94, 3.0],
    [690, 156, 0.8, 2.1],
  ])
    ga_bee(f, x, y, s, a, 0.16);
}
Object.assign(SKILLS, {
  ga_forms: {
    name: "Verb forms",
    domain: "Standard English Conventions",
    art: ga_forms,
    c: [520, 940],
    start: [520, 960],
  },
  ga_tense: {
    name: "Verb tense",
    domain: "Standard English Conventions",
    art: ga_tense,
    c: [520, 640],
    start: [164, 620],
  },
  ga_modif: {
    name: "Subject-modifier placement",
    domain: "Standard English Conventions",
    art: ga_modif,
    c: [392, 172],
    start: [392, 172],
  },
  ga_poss: {
    name: "Plurals and possessives",
    domain: "Standard English Conventions",
    art: ga_poss,
    c: [526, 690],
    start: [526, 690],
  },
});

/* ---- Linear equations in one variable: x and three ones on this side, seven ones on that, and the beam is level (x = 4) ---- */
function ga_linone(f) {
  const X = 520,
    Y = 262,
    AR = 262,
    U = 70,
    PY = 768; // the pivot, the arm, a unit block, the pans
  // the stand
  for (const [w, y, h, b] of [
    [520, 1034, 40, 0.2],
    [430, 996, 40, 0.26],
  ])
    f.lay(
      (c) => {
        rr(c, X - w / 2, y, w, h, 8);
        c.fill();
      },
      EDGE(b, 0.2, 12)
    );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(X - 122, 996);
      c.bezierCurveTo(X - 60, 980, X - 30, 940, X - 24, 860);
      c.lineTo(X - 17, Y);
      c.lineTo(X + 17, Y);
      c.lineTo(X + 24, 860);
      c.bezierCurveTo(X + 30, 940, X + 60, 980, X + 122, 996);
      c.fill();
    },
    { h: 0.36, w: 24, mode: "over", base: 0.24, art: true, ink: "edge" }
  );
  for (const [y, w] of [
    [858, 78],
    [640, 62],
    [500, 56],
  ])
    f.lay(
      (c) => {
        rr(c, X - w / 2, y, w, 20, 10);
        c.fill();
      },
      EDGE(0.46, 0.2, 10)
    );
  // the plate that shows it is level: its pointer stands on the middle mark
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, 178, 62 * RAD, 118 * RAD);
      c.arc(X, Y, 128, 118 * RAD, 62 * RAD, true);
      c.closePath();
      c.fill();
    },
    EDGE(0.5, 0.14, 8)
  );
  f.lay(
    (c) => {
      for (let d = -24; d <= 24; d += 4) {
        const a = (90 + d) * RAD,
          l = d ? (d % 8 ? 13 : 20) : 30;
        stroke(c, d ? 4 : 7, [
          [X + 170 * Math.cos(a), Y + 170 * Math.sin(a)],
          [X + (170 - l) * Math.cos(a), Y + (170 - l) * Math.sin(a)],
        ]);
      }
    },
    { h: 0.09, w: 3, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(
    (c) =>
      ga_fill(c, [
        [X - 9, Y],
        [X + 9, Y],
        [X, Y + 146],
      ]),
    { h: 0.24, w: 6, mode: "over", base: 0.66, art: true, ink: "fill" }
  );
  // the beam, a bridge of struts, both arms the same
  const top = (d) => Y - 54 + 40 * (d / AR) ** 2,
    bot = (d) => Y + 34 - 22 * (d / AR) ** 2,
    D = range(41).map((i) => -AR - 14 + ((2 * AR + 28) * i) / 40);
  f.lay(
    (c) => {
      ga_fill(c, [
        ...D.map((d) => [X + d, top(d)]),
        ...D.slice()
          .reverse()
          .map((d) => [X + d, bot(d)]),
      ]);
    },
    { h: 0.3, w: 12, mode: "over", base: 0.42, art: true, ink: "edge", inkW: 3 }
  );
  f.lay(
    (c) => {
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const a = 40 + i * 42,
            b = a + 34,
            g = 11,
            up = i % 2;
          ga_fill(
            c,
            (up
              ? [
                  [a, top(a) + g],
                  [b, top(b) + g],
                  [(a + b) / 2, bot((a + b) / 2) - g],
                ]
              : [
                  [a, bot(a) - g],
                  [b, bot(b) - g],
                  [(a + b) / 2, top((a + b) / 2) + g],
                ]
            ).map(([d, y]) => [X + s * d, y])
          );
        }
    },
    { h: 0.2, w: 7, mode: "cut", eng: true, ink: "edge", inkW: 1.6 }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y - 8, 44, 0, 7);
      c.fill();
    },
    EDGE(0.7, 0.24, 20)
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y - 8, 17, 0, 7);
      c.fill();
    },
    { h: 0.2, w: 14, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(X - 24, Y - 56);
      c.quadraticCurveTo(X - 10, Y - 84, X, Y - 128);
      c.quadraticCurveTo(X + 10, Y - 84, X + 24, Y - 56);
      c.fill();
    },
    EDGE(0.5, 0.26, 16)
  );
  for (const s of [-1, 1]) {
    const px = X + s * AR,
      hw = 158;
    f.lay(
      (c) => {
        c.lineWidth = 8;
        c.beginPath();
        c.arc(px, Y + 18, 18, 0, 7);
        c.stroke();
      },
      { h: 0.24, w: 4, mode: "over", base: 0.6, art: true, ink: "fill" }
    );
    f.lay(
      (c) => {
        for (const e of [-1, 1])
          stroke(c, 7, [
            [px, Y + 38],
            [px + e * (hw - 8), PY],
          ]);
      },
      { h: 0.2, w: 3.5, mode: "over", base: 0.2, art: true, ink: "fill" }
    );
    f.lay(
      (c) => {
        for (const e of [-1, 1])
          for (let i = 1; i < 34; i++) {
            const u = i / 34;
            c.beginPath();
            c.arc(px + e * (hw - 8) * u, Y + 38 + (PY - Y - 38) * u, 6.4, 0, 7);
            c.fill();
          }
      },
      { h: 0.12, w: 6, art: true }
    );
    f.lay(
      (c) => {
        c.beginPath();
        c.moveTo(px - hw, PY);
        c.lineTo(px + hw, PY);
        c.bezierCurveTo(px + hw - 24, PY + 62, px + 70, PY + 84, px, PY + 84);
        c.bezierCurveTo(px - 70, PY + 84, px - hw + 24, PY + 62, px - hw, PY);
        c.fill();
      },
      { h: 0.36, w: 52, mode: "over", base: 0.3, art: true, ink: "edge", inkW: 3 }
    );
    f.lay(
      (c) => {
        rr(c, px - hw - 9, PY - 9, 2 * hw + 18, 19, 9);
        c.fill();
      },
      { h: 0.24, w: 9, mode: "over", base: 0.52, art: true, ink: "fill" }
    );
    const unit = (x, y) => {
      f.lay(
        (c) => {
          rr(c, x + 2, y + 2, U - 4, U - 4, 7);
          c.fill();
        },
        {
          h: 0.3,
          w: 10,
          shape: "bevel",
          mode: "over",
          base: 0.3,
          art: true,
          ink: "edge",
          inkW: 2.6,
        }
      );
      f.lay(
        (c) => {
          c.font = "400 52px Stix";
          c.lineWidth = 2;
          c.textAlign = "center";
          c.fillText("1", x + U / 2 - 1, y + 51);
          c.strokeText("1", x + U / 2 - 1, y + 51);
        },
        { h: 0.2, w: 4, art: true, ink: "fill" }
      );
    };
    const B = PY - 9 - U;
    if (s > 0) {
      for (let i = 0; i < 4; i++) unit(px - 2 * U + i * U, B);
      for (let i = 0; i < 3; i++) unit(px - 1.5 * U + i * U, B - U);
    } else {
      f.lay(
        (c) => {
          rr(c, px - 2 * U + 2, B - U + 2, 2 * U - 4, 2 * U - 4, 11);
          c.fill();
        },
        {
          h: 0.36,
          w: 16,
          shape: "bevel",
          mode: "over",
          base: 0.34,
          art: true,
          ink: "edge",
          inkW: 3.4,
        }
      );
      label(f, "x", px - U - 2, B + 28, 138);
      unit(px, B);
      unit(px + U, B);
      unit(px + U / 2, B - U);
    }
  }
  f.lay(
    (c) => {
      rr(c, X - 178, 900, 356, 100, 14);
      c.fill();
    },
    EDGE(0.56, 0.16, 12)
  );
  label(f, "x + 3 = 7", X, 974, 78);
}

/* ---- Number of solutions to a linear equation: lines that cross once, never, and everywhere ---- */
function ga_nsol(f) {
  const R = 205,
    C = [
      [520, 316],
      [296, 776],
      [744, 776],
    ],
    u = 41;
  // the three rings hold one another
  f.lay(
    (c) => {
      for (const [a, b] of [
        [0, 1],
        [0, 2],
        [1, 2],
      ])
        stroke(c, 60, [C[a], C[b]]);
    },
    { h: 0.16, w: 16, mode: "over", base: 0.06, art: true, ink: "edge" }
  );
  C.forEach(([x, y], k) => {
    const cl = (r, d) => (c) => {
        c.save();
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.clip();
        d(c);
        c.restore();
      },
      P = (p, q) => [x + p * u, y - q * u],
      L = (m, b) => [P(-6, -6 * m + b), P(6, 6 * m + b)];
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(x, y, R + 14, 0, 7);
        c.fill();
      },
      { h: 0.34, w: 14, mode: "over", base: 0.2, art: true, ink: "edge", inkW: 3 }
    );
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(x, y, R - 16, 0, 7);
        c.fill();
      },
      { h: 0.34, w: 9, mode: "cut", ink: "edge" }
    );
    f.lay(
      (c) => {
        for (let i = 0; i < 48; i++) {
          const a = (i * PI2) / 48;
          c.beginPath();
          c.arc(x + (R - 1) * Math.cos(a), y + (R - 1) * Math.sin(a), 6, 0, 7);
          c.fill();
        }
      },
      { h: 0.12, w: 6, art: true }
    );
    f.lay(
      cl(R - 18, (c) => {
        for (let i = -4; i <= 4; i++) {
          stroke(c, i ? 3 : 7, [P(i, -5), P(i, 5)]);
          stroke(c, i ? 3 : 7, [P(-5, i), P(5, i)]);
        }
      }),
      { h: 0.08, w: 2.4, mode: "cut", eng: true }
    );
    const line = (m, b, w = 21, base = 0.3) =>
      f.lay(
        cl(R - 20, (c) => stroke(c, w, L(m, b))),
        { h: 0.34, w: w / 2, mode: "over", base, art: true, ink: "fill" }
      );
    if (k === 0) {
      line(2, -1);
      line(-0.5, 1.5, 21, 0.36);
      f.lay(
        (c) => {
          c.beginPath();
          c.arc(...P(1, 1), 24, 0, 7);
          c.fill();
        },
        { h: 0.4, w: 22, mode: "over", base: 0.5, art: true, ink: "fill" }
      );
    } // 2x − 1 = −x/2 + 3/2 at (1, 1)
    if (k === 1) {
      line(1, 2);
      line(1, -2);
    }
    if (k === 2) {
      f.lay(
        cl(R - 20, (c) => stroke(c, 62, L(1, 0))),
        { h: 0.24, w: 14, mode: "over", base: 0.2, art: true, ink: "edge", inkW: 3.4 }
      );
      f.lay(
        cl(R - 20, (c) => stroke(c, 21, L(1, 0))),
        { h: 0.3, w: 10.5, mode: "over", base: 0.46, art: true, ink: "fill" }
      );
    }
    // how many
    const by = y + R + 22;
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(x, by, 66, 0, 7);
        c.fill();
      },
      { h: 0.3, w: 14, mode: "over", base: 0.46, art: true, ink: "edge", inkW: 3 }
    );
    if (k < 2)
      f.lay(
        (c) => {
          c.font = "660 92px Hanken";
          c.textAlign = "center";
          c.fillText(k ? "0" : "1", x - (k ? 0 : 3), by + 33);
        },
        { h: 0.34, w: 7, art: true, ink: "fill" }
      );
    else
      f.lay(
        (c) => {
          c.lineWidth = 12;
          c.beginPath();
          for (let i = 0; i <= 90; i++) {
            const t = (i / 90) * PI2,
              d = 1 + Math.sin(t) ** 2;
            c.lineTo(x + (47 * Math.cos(t)) / d, by + (56 * Math.sin(t) * Math.cos(t)) / d);
          }
          c.closePath();
          c.stroke();
        },
        { h: 0.34, w: 6, art: true, ink: "fill" }
      );
  });
}

/* ---- Linear equation word problems: bamboo that starts at 3 and grows by the same 2 every week: y = 2x + 3 ---- */
function ga_linword(f) {
  seed = 67;
  const G = 938,
    U = 58,
    xs = range(5).map((k) => 196 + k * 162),
    top = (k) => G - (2 * k + 3) * U; // one unit is 58 px
  hills(f, [
    [
      [
        [60, 700],
        [170, 640],
        [300, 690],
        [420, 610],
        [560, 660],
        [700, 560],
        [820, 600],
        [980, 520],
      ],
      0,
      [
        [
          [420, 610],
          [412, 670],
          [440, 720],
        ],
        [
          [700, 560],
          [690, 630],
          [722, 690],
        ],
      ],
    ],
  ]);
  f.lay(
    ga_in((c) =>
      ga_fill(c, [
        [60, G],
        [980, G],
        [980, 1130],
        [60, 1130],
      ])
    ),
    { h: 0.12, w: 10, mode: "over", base: 0.18, art: true, ink: "edge" }
  );
  // the rule at the side: a mark for every unit
  f.lay(ga_rect(94, G - 13 * U, 42, 13 * U, 4), EDGE(0.16, 0.12, 6));
  f.lay(
    (c) => {
      for (let i = 0; i <= 13; i++)
        stroke(c, i % 1 ? 3 : 5, [
          [97, G - i * U],
          [i % 5 ? 116 : 131, G - i * U],
        ]);
    },
    { h: 0.09, w: 2.6, mode: "cut", eng: true, ink: "fill" }
  );
  // the height each one started from
  f.lay(
    ga_in((c) => {
      c.setLineDash([18, 15]);
      stroke(c, 7, [
        [140, G - 3 * U],
        [958, G - 3 * U],
      ]);
    }),
    { h: 0.2, w: 3.5, mode: "over", base: 0.14, art: true, ink: "fill" }
  );
  xs.forEach((x, k) => {
    const seg = (y0, y1, start) => {
      const w = start ? 30 : 26;
      f.lay(
        (c) => {
          c.beginPath();
          c.moveTo(x - w, y0);
          c.bezierCurveTo(x - w + 9, y0 - 20, x - w + 8, y1 + 22, x - w + 2, y1);
          c.lineTo(x + w - 2, y1);
          c.bezierCurveTo(x + w - 8, y1 + 22, x + w - 9, y0 - 20, x + w, y0);
          c.fill();
        },
        { h: 0.4, w: 27, mode: "over", base: 0.26, art: true, ink: "edge", inkW: 3 }
      );
      f.lay(
        (c) => {
          for (const q of [-11, 1, 12])
            stroke(c, 2.6, [
              [x + q, y0 - 14],
              [x + q, y1 + 14],
            ]);
        },
        { h: 0.05, w: 1.5, mode: "cut" }
      );
      f.lay(
        (c) => {
          rr(c, x - w - 5, y1 - 6, 2 * w + 10, 12, 6);
          c.fill();
        },
        { h: 0.24, w: 6, mode: "over", base: 0.5, art: true, ink: "fill" }
      );
    };
    seg(G, G - 3 * U, true);
    for (let i = 0; i < k; i++) seg(G - (3 + 2 * i) * U, G - (5 + 2 * i) * U);
    // leaves, from the joints and the tip
    const leaf = (px, py, a, l, base) => {
      const P = ga_curve([
        [px, py],
        [px + l * 0.5 * Math.cos(a), py + l * 0.5 * Math.sin(a) - 7],
        [px + l * Math.cos(a), py + l * Math.sin(a) + 30],
      ]);
      f.lay(
        ga_in((c) =>
          ga_fill(
            c,
            ga_ribbon(P, (u) => 19 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.14)) ** 1.1 + 1)
          )
        ),
        { h: 0.22, w: 10, mode: "over", base, art: true, ink: "edge" }
      );
      f.lay(
        ga_in((c) => stroke(c, 2.8, P)),
        { h: 0.06, w: 1.6, mode: "cut", eng: true }
      );
    };
    for (const [a, l] of [
      [-2.0, 104],
      [-1.05, 96],
      [-2.72, 104],
      [-0.42, 106],
    ])
      leaf(x, top(k) - 4, a, l, a < -1.57 === a > -2.6 ? 0.34 : 0.3);
    if (k > 1) {
      const s = k % 2 ? 1 : -1,
        y = G - (2 * k + 1) * U - 2;
      leaf(x + s * 24, y, s > 0 ? -0.9 : -2.24, 62, 0.22);
      leaf(x + s * 24, y, s > 0 ? -0.1 : -3.04, 58, 0.24);
    }
  });
  // the straight line their tops make
  const m = (top(4) - top(0)) / (xs[4] - xs[0]),
    on = (x) => [x, top(0) + m * (x - xs[0])];
  f.lay(
    ga_in((c) => stroke(c, 12, [on(140), on(958)])),
    { h: 0.3, w: 6, mode: "over", base: 0.68, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      xs.forEach((x, k) => {
        c.beginPath();
        c.arc(x, top(k), 18, 0, 7);
        c.fill();
      });
    },
    { h: 0.34, w: 17, mode: "over", base: 0.72, art: true, ink: "fill" }
  );
  // a stone for each week
  xs.forEach((x, k) => {
    f.lay(
      (c) => {
        c.beginPath();
        c.moveTo(x - 50, 1076);
        c.lineTo(x - 50, 1006);
        c.arc(x, 1006, 50, Math.PI, 0);
        c.lineTo(x + 50, 1076);
        c.fill();
      },
      { h: 0.3, w: 16, mode: "over", base: 0.4, art: true, ink: "edge", inkW: 3 }
    );
    f.lay(
      (c) => {
        c.font = "660 74px Hanken";
        c.textAlign = "center";
        c.fillText(String(k), x, 1050);
      },
      { h: 0.28, w: 6, art: true, ink: "fill" }
    );
  });
  ga_grass(f, 84, 956, 1076, 1098, 90, 10, 24);
  f.lay(
    (c) => {
      rr(c, 170, 124, 432, 122, 16);
      c.fill();
    },
    EDGE(0.2, 0.14, 12)
  );
  ga_math(f, ["y = 2x + 3"], 386, 214, 92);
}

/* ---- Graphs of linear equations: a girder laid across both axes: 3x + 2y = 6, through (2, 0) and (0, 3) ---- */
function ga_lingraph(f) {
  const U = 130,
    O = [396, 776],
    P = (x, y) => [O[0] + x * U, O[1] - y * U],
    L = (x) => -1.5 * x + 3,
    a = Math.atan2(1.5, 1); // the way it runs on the card, down to the right
  f.lay(
    ga_in((c) => c.fillRect(60, 60, 940, 1060)),
    { h: 0.03, w: 4, mode: "over", base: 0.03, art: true }
  );
  f.lay(
    ga_in((c) => {
      for (let i = -3; i <= 5; i++) stroke(c, 4.4, [P(i, 7), P(i, -4)]);
      for (let j = -3; j <= 6; j++) stroke(c, 4.4, [P(-3, j), P(6, j)]);
    }),
    { h: 0.07, w: 2, mode: "cut", eng: true }
  );
  f.lay((c) => ga_fill(c, [P(0, 0), P(2, 0), P(0, 3)]), { h: 0.14, w: 9, art: true, ink: "edge" });
  const post = (p, q, dir) => {
    f.lay((c) => stroke(c, 24, [p, q]), {
      h: 0.22,
      w: 12,
      mode: "over",
      base: 0.14,
      art: true,
      ink: "edge",
    });
    f.lay(
      (c) => {
        stroke(c, 8, [p, q]);
        arrowAt(c, ...q, dir, 1.5);
      },
      { h: 0.18, w: 4, art: true, ink: "fill" }
    );
  };
  post(P(-2.2, 0), P(4.0, 0), 0);
  post(P(0, -2.2), P(0, 4.98), -Math.PI / 2);
  f.lay(
    (c) => {
      for (let i = -2; i <= 3; i++) if (i) stroke(c, 8, [P(i, 0.17), P(i, -0.17)]);
      for (let j = -2; j <= 4; j++) if (j) stroke(c, 8, [P(0.17, j), P(-0.17, j)]);
    },
    { h: 0.14, w: 4, art: true, ink: "fill" }
  );
  // the girder: two flanges and a web of struts, its middle line exactly on the graph
  const T = (d) =>
      ga_in((c) => {
        c.translate(...P(0, 3));
        c.rotate(a);
        d(c);
      }),
    l0 = -430,
    l1 = 960,
    w = 37;
  f.lay(
    T((c) => c.fillRect(l0, -w, l1 - l0, 2 * w)),
    { h: 0.12, w: 8, mode: "over", base: 0.42, art: true, ink: "edge", inkW: 3 }
  );
  f.lay(
    T((c) => {
      const s = 58.6;
      for (let i = -8; i < 17; i++) {
        const x = i * s;
        ga_fill(c, [
          [x + 9, -w + 15],
          [x + s - 9, -w + 15],
          [x + s / 2, -3 + 0],
        ]);
        ga_fill(c, [
          [x + 9, w - 15],
          [x + s - 9, w - 15],
          [x + s / 2, 3],
        ]);
      }
    }),
    { h: 0.16, w: 6, mode: "cut", eng: true }
  );
  f.lay(
    T((c) => {
      for (const s of [-1, 1]) c.fillRect(l0, s * (w - 6) - 6.5, l1 - l0, 13);
    }),
    { h: 0.2, w: 6.5, mode: "over", base: 0.54, art: true, ink: "fill" }
  );
  for (const q of [P(0, 3), P(2, 0)]) {
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(...q, 48, 0, 7);
        c.fill();
      },
      { h: 0.24, w: 16, mode: "over", base: 0.6, art: true, ink: "edge", inkW: 3 }
    );
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(...q, 25, 0, 7);
        c.fill();
      },
      { h: 0.34, w: 23, art: true, ink: "fill" }
    );
  }
  const tag = (t, x, y, W0) => {
    f.lay(
      (c) => {
        rr(c, x - W0 / 2, y - 62, W0, 92, 14);
        c.fill();
      },
      EDGE(0.12, 0.14, 11)
    );
    label(f, t, x, y + 8, 78);
  };
  tag("(0, 3)", 212, P(0, 3)[1] + 20, 212);
  tag("(2, 0)", 806, P(2, 0)[1] - 74, 212);
  label(f, "x", 934, O[1] + 62, 66);
  label(f, "y", O[0] + 62, 142, 66);
}

/* ---- Parallel and perpendicular lines: slopes 2 and 2, and −1/2 square across them ---- */
function ga_parper(f) {
  const U = 86,
    O = [520, 587],
    P = (x, y) => [O[0] + x * U, O[1] - y * U],
    up = Math.atan2(-2, 1),
    dn = Math.atan2(1, 2); // up the slope of 2; down the slope of −1/2
  f.lay(
    ga_in((c) => {
      for (let i = -5; i <= 5; i++)
        for (let j = -6; j <= 6; j++) {
          c.beginPath();
          c.arc(...P(i, j), 9, 0, 7);
          c.fill();
        }
    }),
    { h: 0.2, w: 9, art: true, ink: "edge", inkW: 1.4 }
  );
  const beam = (q, a, base, t, off, z = 58) => {
    const T = (d) =>
        ga_in((c) => {
          c.translate(...q);
          c.rotate(a);
          d(c);
        }),
      w = 50;
    f.lay(
      T((c) => c.fillRect(-900, -w, 1800, 2 * w)),
      { h: 0.26, w: 15, shape: "bevel", mode: "over", base, art: true, ink: "edge", inkW: 3.6 }
    );
    f.lay(
      T((c) => {
        for (const s of [-1, 1])
          stroke(c, 7, [
            [-900, s * (w - 16)],
            [900, s * (w - 16)],
          ]);
      }),
      { h: 0.09, w: 3, mode: "cut", eng: true, ink: "fill" }
    );
    f.lay(
      T((c) => {
        for (const o of off) {
          c.font = `640 ${z}px Hanken`;
          c.textAlign = "center";
          c.fillText(t, o, z * 0.33);
        }
      }),
      { h: 0.26, w: 5, art: true, ink: "fill" }
    );
  };
  beam([520, 587], dn, 0.12, "slope −1/2", [0], 47);
  beam(P(-2, 1), up, 0.34, "slope 2", [250, -250]);
  beam(P(2, -1), up, 0.34, "slope 2", [250, -250]);
  // square corners where they meet, and a bolt on the very point
  for (const q of [P(-2, 1), P(2, -1)]) {
    f.lay(
      (c) => {
        c.translate(...q);
        c.rotate(dn);
        c.lineWidth = 11;
        c.strokeRect(50, -50 - 66, 66, 66);
      },
      { h: 0.26, w: 5.5, mode: "over", base: 0.4, art: true, ink: "fill" }
    );
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(...q, 31, 0, 7);
        c.fill();
      },
      { h: 0.36, w: 29, mode: "over", base: 0.6, art: true, ink: "fill" }
    );
  }
}

/* ---- Linear functions: a winding stair: every whole turn lifts you by the same height ---- */
function ga_linfun(f) {
  const X = 408,
    R = 252,
    r = 50,
    e = 0.2,
    Y0 = 1000,
    PI_ = 236,
    N = 16,
    TURN = 3,
    at = (rad, t, y) => [X + rad * Math.cos(t), y + rad * e * Math.sin(t)],
    yOf = (t) => Y0 - (PI_ * t) / PI2; // t counts up as you climb
  f.lay(
    (c) => {
      c.beginPath();
      c.ellipse(X, Y0 + 34, 292, 66, 0, 0, 7);
      c.fill();
    },
    EDGE(0.08, 0.2, 14)
  );
  f.lay(
    (c) => {
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(X, Y0 + 30, 268, 57, 0, 0, 7);
      c.stroke();
    },
    { h: 0.08, w: 2, mode: "cut", eng: true }
  );
  const steps = range(N * TURN + 1).map((i) => {
    const t0 = (i * PI2) / N,
      t1 = ((i + 1.12) * PI2) / N,
      m = (t0 + t1) / 2;
    return { i, t0, t1, y: yOf(t0), z: Math.sin(m) };
  });
  const rail = (front) => {
    const n = N * TURN * 6,
      S = [];
    let cur = null;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * TURN * PI2,
        z = Math.sin(t + 1e-6) >= 0;
      if (z === front) {
        (cur ??= []).push(at(R - 8, t, yOf(t) - 92));
      } else if (cur) {
        cur.push(at(R - 8, t, yOf(t) - 92));
        S.push(cur);
        cur = null;
      }
    }
    if (cur) S.push(cur);
    return S;
  };
  const draw = (s) => {
    const b = 0.26 + 0.2 * s.z,
      A = range(7).map((k) => s.t0 + ((s.t1 - s.t0) * k) / 6),
      th = 20,
      tread = [
        ...A.map((t) => at(R, t, s.y)),
        ...A.slice()
          .reverse()
          .map((t) => at(r - 8, t, s.y)),
      ];
    const all = [
      ...A.map((t) => at(R, t, s.y + th)),
      ...A.slice()
        .reverse()
        .map((t) => at(R, t, s.y)),
    ];
    f.lay(
      (c) => {
        ga_fill(
          c,
          tread.map(([x, y]) => [x, y + th])
        );
        ga_fill(c, all);
        ga_fill(c, tread);
      },
      { h: 0.1, w: 8, mode: "over", base: b, art: true, ink: "edge", inkW: 2 }
    );
    f.lay((c) => ga_fill(c, tread), {
      h: 0.14,
      w: 6,
      mode: "over",
      base: b + 0.1,
      art: true,
      ink: "edge",
      inkW: 1.8,
    });
    const p = at(R - 8, s.t0 + 0.12, s.y);
    f.lay((c) => stroke(c, 5, [p, [p[0], p[1] - 90 - (PI_ * 0.12) / PI2]]), {
      h: 0.14,
      w: 2.6,
      mode: "over",
      base: b + 0.1,
      art: true,
      ink: s.z >= 0 ? "fill" : null,
    });
  };
  const byDepth = steps.slice().sort((a, b) => a.z - b.z || a.i - b.i);
  byDepth.filter((s) => s.z < 0).forEach(draw);
  f.lay((c) => rail(false).forEach((q) => stroke(c, 9, q)), {
    h: 0.2,
    w: 4.5,
    mode: "over",
    base: 0.24,
    art: true,
    ink: "fill",
  });
  // the newel it winds round
  const YT = Y0 - PI_ * TURN - 96;
  f.lay(
    (c) => {
      rr(c, X - r, YT, 2 * r, Y0 - YT + 30, 6);
      c.fill();
    },
    { h: 0.5, w: r, mode: "over", base: 0.28, art: true, ink: "edge", inkW: 3 }
  );
  f.lay(
    (c) => {
      for (let i = -2; i <= 2; i++)
        stroke(c, 4, [
          [X + r * Math.sin(i * 0.5), YT + 16],
          [X + r * Math.sin(i * 0.5), Y0 + 14],
        ]);
    },
    { h: 0.06, w: 2.2, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      rr(c, X - 66, YT - 14, 132, 24, 8);
      c.fill();
    },
    EDGE(0.6, 0.2, 11)
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, YT - 48, 38, 0, 7);
      c.fill();
    },
    { h: 0.6, w: 38, mode: "over", base: 0.4, art: true, ink: "edge" }
  );
  byDepth.filter((s) => s.z >= 0).forEach(draw);
  f.lay((c) => rail(true).forEach((q) => stroke(c, 13, q)), {
    h: 0.3,
    w: 6.5,
    mode: "over",
    base: 0.7,
    art: true,
    ink: "fill",
  });
  // the same rise for each turn
  f.lay(
    (c) => {
      stroke(c, 9, [
        [764, Y0],
        [764, Y0 - TURN * PI_],
      ]);
      for (let k = 0; k <= TURN; k++)
        stroke(c, 9, [
          [738, Y0 - k * PI_],
          [790, Y0 - k * PI_],
        ]);
    },
    { h: 0.28, w: 4.5, mode: "over", base: 0.16, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.setLineDash([4, 15]);
      for (let k = 0; k <= TURN; k++)
        stroke(c, 6, [
          [X + R + 12, Y0 - k * PI_],
          [730, Y0 - k * PI_],
        ]);
    },
    { h: 0.18, w: 3, art: true, ink: "fill" }
  );
  for (let k = 0; k <= TURN; k++) {
    f.lay(
      (c) => {
        rr(c, 802, Y0 - k * PI_ - 46, 146, 92, 14);
        c.fill();
      },
      EDGE(0.12, 0.14, 11)
    );
    label(f, `f(${k})`, 875, Y0 - k * PI_ + 24, 74);
  }
}

/* ---- Systems of linear equations: y = x + 1 from the left, y = −2x + 10 from the right, one point in both: (3, 4) ---- */
function ga_sys(f) {
  seed = 71;
  const U = 124,
    G = 900,
    P = (x, y) => [150 + (x + 1) * U, G - y * U],
    A = P(-1, 0),
    B = P(5, 0),
    M = P(3, 4),
    a1 = -Math.PI / 4,
    a2 = Math.atan2(-2, -1),
    sp = 0.088;
  // the night: round stars, bands of cloud, the grid faint over all
  f.lay(
    ga_in((c) => {
      c.beginPath();
      c.rect(60, 60, 940, G - 60);
      c.clip();
      for (let x = -2; x <= 6; x++) stroke(c, 3, [P(x, 0), P(x, 7)]);
      for (let y = 1; y <= 7; y++) stroke(c, 3, [P(-2, y), P(6, y)]);
    }),
    { h: 0.06, w: 1.8, mode: "cut", eng: true }
  );
  const beam = (S, a) => {
      const L = 1400;
      return [
        S,
        [S[0] + L * Math.cos(a - sp), S[1] + L * Math.sin(a - sp)],
        [S[0] + L * Math.cos(a + sp), S[1] + L * Math.sin(a + sp)],
      ];
    },
    b1 = beam(A, a1),
    b2 = beam(B, a2),
    wide = (S, a) => (c) => {
      const L = 1400;
      ga_fill(c, [
        [S[0] + 42 * Math.sin(a), S[1] - 42 * Math.cos(a)],
        [S[0] + L * Math.cos(a - sp), S[1] + L * Math.sin(a - sp)],
        [S[0] + L * Math.cos(a + sp), S[1] + L * Math.sin(a + sp)],
        [S[0] - 42 * Math.sin(a), S[1] + 42 * Math.cos(a)],
      ]);
    };
  f.lay(ga_in(wide(A, a1)), { h: 0.13, w: 9, art: true, ink: "edge", inkW: 3 });
  f.lay(ga_in(wide(B, a2)), { h: 0.13, w: 9, art: true, ink: "edge", inkW: 3 }); // where they cross, twice the light
  f.lay(
    ga_in((c) => {
      stroke(c, 9, [A, [A[0] + 1300 * Math.cos(a1), A[1] + 1300 * Math.sin(a1)]]);
      stroke(c, 9, [B, [B[0] + 1300 * Math.cos(a2), B[1] + 1300 * Math.sin(a2)]]);
    }),
    { h: 0.24, w: 4.5, art: true, ink: "fill" }
  );
  f.lay(
    ga_in((c) => {
      for (const [S, a] of [
        [A, a1],
        [B, a2],
      ])
        for (const q of [-0.76, -0.52, -0.28, 0.28, 0.52, 0.76]) {
          const g = (d) => [
            S[0] + d * Math.cos(a) - (42 + d * 0.058) * q * Math.sin(a),
            S[1] + d * Math.sin(a) + (42 + d * 0.058) * q * Math.cos(a),
          ];
          stroke(c, 3, [g(70), g(1400)]);
        }
    }),
    { h: 0.045, w: 1.6, mode: "cut", eng: true }
  ); // the light has its own grain
  f.lay(
    ga_in((c) => {
      for (let i = 0; i < 60; i++) {
        const x = ran(90, 950),
          y = ran(92, 760),
          r = ran(3, 7);
        if (
          Math.abs(x - A[0] - (A[1] - y)) < 130 ||
          Math.abs(x - (B[0] - (B[1] - y) / 2)) < 90 ||
          Math.hypot(x - 800, y - M[1]) < 170
        )
          continue;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }
    }),
    { h: 0.2, w: 4, art: true, ink: "fill" }
  );
  // the one point
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(...M, 74, 0, 7);
      c.fill();
    },
    { h: 0.22, w: 16, mode: "over", base: 0.34, art: true, ink: "edge", inkW: 3 }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(...M, 38, 0, 7);
      c.fill();
    },
    { h: 0.44, w: 36, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 6;
      c.beginPath();
      c.arc(...M, 55, 0, 7);
      c.stroke();
    },
    { h: 0.1, w: 3, mode: "cut", eng: true }
  );
  // the ground is the x-axis: a mark at each whole number
  f.lay(
    ga_in((c) => c.fillRect(60, G, 940, 240)),
    { h: 0.14, w: 12, mode: "over", base: 0.2, art: true }
  );
  f.lay(
    ga_in((c) => {
      stroke(c, 13, [
        [50, G],
        [1000, G],
      ]);
      for (let x = -1; x <= 5; x++) stroke(c, 8, [P(x, 0), [P(x, 0)[0], G + 26]]);
    }),
    { h: 0.24, w: 6.5, mode: "over", base: 0.32, art: true, ink: "fill" }
  );
  // the two lights on their mounts
  for (const [S, a] of [
    [A, a1],
    [B, a2],
  ]) {
    f.lay(
      ga_in((c) => {
        ga_fill(c, [
          [S[0] - 62, G + 52],
          [S[0] - 30, G - 20],
          [S[0] + 30, G - 20],
          [S[0] + 62, G + 52],
        ]);
      }),
      EDGE(0.44, 0.2, 12)
    );
    const T = (d) =>
      ga_in((c) => {
        c.translate(...S);
        c.rotate(a);
        c.scale(1.24, 1.24);
        d(c);
      });
    f.lay(
      T((c) => {
        c.beginPath();
        c.moveTo(52, -50);
        c.lineTo(52, 50);
        c.lineTo(4, 50);
        c.bezierCurveTo(-52, 46, -52, -46, 4, -50);
        c.closePath();
        c.fill();
      }),
      { h: 0.44, w: 40, mode: "over", base: 0.44, art: true, ink: "edge", inkW: 3 }
    );
    f.lay(
      T((c) => {
        rr(c, 48, -57, 19, 114, 7);
        c.fill();
      }),
      { h: 0.24, w: 9, mode: "over", base: 0.66, art: true, ink: "fill" }
    );
    f.lay(
      T((c) => {
        for (const x of [-14, 4, 22])
          stroke(c, 5, [
            [x, -38],
            [x, 38],
          ]);
      }),
      { h: 0.1, w: 2.6, mode: "cut", eng: true }
    );
  }
  const tag = (t, x, y, w, s) => {
    f.lay(
      (c) => {
        rr(c, x - w / 2, y - s * 0.84, w, s * 1.22, 14);
        c.fill();
      },
      EDGE(0.4, 0.14, 11)
    );
    label(f, t, x, y, s);
  };
  tag("y = x + 1", 292, 1030, 348, 72);
  tag("y = −2x + 10", 726, 1030, 440, 72);
  f.lay(
    (c) => {
      rr(c, 758, M[1] - 58, 190, 96, 14);
      c.fill();
    },
    EDGE(0.12, 0.14, 11)
  );
  label(f, "(3, 4)", 852, M[1] + 14, 74);
}

/* ---- Systems of linear equations word problems: two trails, two starts, one place where both are true ---- */
function ga_sysword(f) {
  seed = 73;
  const T = [540, 236];
  hills(f, [
    [
      [
        [60, 520],
        [150, 440],
        [236, 360],
        [300, 410],
        [380, 380],
        [700, 420],
        [806, 330],
        [880, 392],
        [980, 350],
      ],
      0,
      [
        [
          [236, 360],
          [226, 430],
          [256, 490],
        ],
        [
          [806, 330],
          [796, 400],
          [828, 470],
        ],
      ],
    ],
  ]);
  const big = [
    [40, 900],
    [120, 800],
    [196, 730],
    [262, 612],
    [322, 560],
    [392, 430],
    [440, 392],
    [496, 280],
    T,
    [590, 292],
    [640, 380],
    [704, 430],
    [766, 560],
    [838, 620],
    [900, 730],
    [1000, 820],
  ];
  f.lay(
    ga_in((c) => ga_fill(c, [...big, [1000, 1130], [40, 1130]])),
    { h: 0.26, w: 90, shape: "bevel", mode: "over", base: 0.1, art: true, ink: "edge", inkW: 3.4 }
  );
  // its shaded side, cut in strokes; its snow
  f.lay(
    ga_in((c) => {
      poly(c, [...big, [1000, 1130], [40, 1130]]);
      c.clip();
      for (const p of [
        [
          [496, 280],
          [470, 380],
          [492, 460],
          [440, 560],
        ],
        [
          [392, 430],
          [380, 520],
          [410, 600],
          [350, 700],
        ],
        [
          [262, 612],
          [252, 700],
          [280, 780],
        ],
        [
          [640, 380],
          [650, 470],
          [622, 560],
          [668, 650],
        ],
        [
          [766, 560],
          [752, 650],
          [786, 740],
        ],
        [
          [540, 440],
          [528, 540],
          [562, 620],
          [540, 710],
        ],
        [
          [540, 830],
          [556, 900],
          [532, 980],
        ],
        [
          [610, 720],
          [598, 800],
          [622, 860],
        ],
      ])
        stroke(c, 6, p);
    }),
    { h: 0.09, w: 3, mode: "cut", eng: true }
  );
  f.lay(
    (c) =>
      ga_fill(c, [
        T,
        [590, 292],
        [628, 358],
        [604, 392],
        [584, 356],
        [562, 420],
        [536, 372],
        [508, 430],
        [492, 366],
        [462, 400],
        [450, 376],
        [496, 280],
      ]),
    { h: 0.16, w: 14, shape: "bevel", mode: "over", base: 0.4, art: true, ink: "edge", inkW: 3 }
  );
  // the two trails: wide by the reader, narrow by the top
  const trail = (ps) => {
    const P = ga_curve(ps, false, 16),
      w = (u) => 44 * (1 - u) ** 0.8 + 15;
    f.lay(
      ga_in((c) => ga_fill(c, ga_ribbon(P, w))),
      { h: 0.1, w: 5, shape: "bevel", mode: "over", base: 0.42, art: true, ink: "edge", inkW: 3.6 }
    );
    f.lay(
      ga_in((c) => {
        let d = 0;
        for (let i = 2; i < P.length - 8; i++) {
          const [x, y] = P[i],
            [X, Y] = P[i + 1],
            n = Math.hypot(X - x, Y - y),
            s = 1 - i / P.length;
          d += n;
          if (d > 15 + 22 * s) {
            d = 0;
            c.save();
            c.translate(x, y);
            c.rotate(Math.atan2(Y - y, X - x));
            c.beginPath();
            c.ellipse(0, 0, 4.5 + 6 * s, 3 + 3.6 * s, 0, 0, 7);
            c.fill();
            c.restore();
          }
        }
      }),
      { h: 0.16, w: 5, art: true, ink: "fill" }
    );
  };
  trail([
    [176, 1110],
    [226, 1010],
    [372, 962],
    [424, 904],
    [300, 850],
    [236, 792],
    [330, 742],
    [452, 716],
    [452, 664],
    [346, 634],
    [330, 582],
    [432, 548],
    [486, 508],
    [428, 470],
    [440, 420],
    [506, 382],
    [512, 318],
    T,
  ]);
  trail([
    [858, 1110],
    [826, 1000],
    [704, 906],
    [714, 826],
    [806, 772],
    [778, 692],
    [664, 640],
    [640, 562],
    [690, 492],
    [630, 430],
    [574, 340],
    T,
  ]);
  // the place they meet: a cairn and its flag
  f.lay(
    (c) => {
      stroke(c, 9, [T, [T[0], 104]]);
    },
    { h: 0.3, w: 4.5, mode: "over", base: 0.5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(T[0] + 4, 106);
      c.bezierCurveTo(T[0] + 50, 88, T[0] + 76, 128, T[0] + 134, 112);
      c.lineTo(T[0] + 112, 142);
      c.lineTo(T[0] + 134, 172);
      c.bezierCurveTo(T[0] + 76, 188, T[0] + 50, 148, T[0] + 4, 166);
      c.fill();
    },
    { h: 0.28, w: 16, mode: "over", base: 0.44, art: true, ink: "fill" }
  );
  for (const [x, y, w] of [
    [-30, 14, 58],
    [26, 16, 52],
    [-6, -4, 60],
    [2, -22, 40],
  ])
    f.lay(
      (c) => {
        c.beginPath();
        c.ellipse(T[0] + x * 0.8, T[1] + y, w / 2, 13, 0.05, 0, 7);
        c.fill();
      },
      EDGE(0.6, 0.24, 12)
    );
  for (const [x, y, h] of [
    [120, 960, 220],
    [180, 1010, 170],
    [420, 1070, 190],
    [470, 1086, 130],
    [596, 1080, 170],
    [650, 1090, 120],
    [920, 930, 210],
    [936, 1050, 220],
    [110, 1090, 200],
    [540, 1096, 140],
  ])
    ga_pine(f, x, y, h, 0.5);
  // a post at each start, with its unknown
  for (const [x, t] of [
    [318, "x"],
    [708, "y"],
  ]) {
    f.lay(
      (c) => {
        rr(c, x - 9, 990, 18, 100, 3);
        c.fill();
      },
      EDGE(0.74, 0.2, 8)
    );
    f.lay(
      (c) => {
        rr(c, x - 54, 926, 108, 88, 12);
        c.fill();
      },
      { h: 0.24, w: 14, mode: "over", base: 0.8, art: true, ink: "edge", inkW: 3 }
    );
    label(f, t, x, 986, 78);
  }
}

/* ---- Linear inequalities: the shore is the line, and the whole sea is the answer: y ≤ x/2 + 1 ---- */
function ga_ineq(f) {
  seed = 79;
  const U = 110,
    O = [360, 640],
    P = (x, y) => [O[0] + x * U, O[1] - y * U],
    sh = (x, d = 0) => O[1] - U * (0.5 * ((x - O[0]) / U) + 1) + d,
    X0 = 40,
    X1 = 1000,
    k = -0.5,
    ang = Math.atan(k); // the shore, in the card's own measure
  const sea = (d) => [
    [X0, sh(X0, d)],
    [X1, sh(X1, d)],
    [X1, 1140],
    [X0, 1140],
  ];
  f.lay(
    ga_in((c) =>
      ga_fill(c, [
        [X0, 40],
        [X1, 40],
        [X1, sh(X1)],
        [X0, sh(X0)],
      ])
    ),
    { h: 0.12, w: 12, mode: "over", base: 0.24, art: true }
  );
  f.lay(
    ga_in((c) => {
      for (let i = 0; i < 520; i++) {
        const x = ran(84, 820),
          d = ran(34, 150) * ran(0.4, 1),
          y = sh(x) - d;
        if (y < 84) continue;
        c.beginPath();
        c.arc(x, y, ran(1.8, 4), 0, 7);
        c.fill();
      }
    }),
    { h: 0.07, w: 2.6, mode: "cut", eng: true }
  );
  // the sea: waves on every part of it
  f.lay(
    ga_in((c) => ga_fill(c, sea(0))),
    { h: 0.02, w: 4, mode: "over", base: 0.02, art: true }
  );
  f.lay(
    ga_in((c) => {
      poly(c, sea(66));
      c.clip();
      for (let r = 0, y = 330; y < 1130; r++, y += 46)
        for (let x = 20 + (r % 2) * 57; x < 1000; x += 114) {
          c.lineWidth = 8;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + 24, y + 2, x + 40, y - 17);
          c.quadraticCurveTo(x + 56, y + 12, x + 88, y);
          c.stroke();
        }
    }),
    { h: 0.16, w: 4, art: true, ink: "fill" }
  );
  f.lay(
    ga_in((c) => {
      for (const [d, w] of [[36, 7]])
        stroke(
          c,
          w,
          range(60).map((i) => {
            const x = X0 + i * 16.3;
            return [x, sh(x, d) + 5 * Math.sin(i * 0.9)];
          })
        );
    }),
    { h: 0.14, w: 3.5, art: true, ink: "fill" }
  );
  // the axes, over land and water
  const ax = { h: 0.24, w: 5, mode: "over", base: 0.34, art: true, ink: "fill" };
  f.lay(
    ga_in((c) => {
      stroke(c, 10, [P(-2.4, 0), P(5.0, 0)]);
      arrowAt(c, ...P(5.08, 0), 0, 1.3);
      stroke(c, 10, [P(0, -3.9), P(0, 4.7)]);
      arrowAt(c, ...P(0, 4.8), -Math.PI / 2, 1.3);
      for (let i = -2; i <= 4; i++) if (i) stroke(c, 7, [P(i, 0.13), P(i, -0.13)]);
      for (let j = -3; j <= 4; j++) if (j) stroke(c, 7, [P(0.13, j), P(-0.13, j)]);
    }),
    ax
  );
  // the boundary, drawn whole because its own points count too
  f.lay(
    ga_in((c) =>
      stroke(c, 58, [
        [X0, sh(X0)],
        [X1, sh(X1)],
      ])
    ),
    { h: 0.14, w: 16, mode: "over", base: 0.3, art: true, ink: "edge", inkW: 2.4 }
  );
  f.lay(
    ga_in((c) =>
      stroke(c, 25, [
        [X0, sh(X0)],
        [X1, sh(X1)],
      ])
    ),
    { h: 0.36, w: 12.5, mode: "over", base: 0.44, art: true, ink: "fill" }
  );
  for (const q of [P(0, 1), P(-2, 0)])
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(...q, 27, 0, 7);
        c.fill();
      },
      { h: 0.34, w: 25, mode: "over", base: 0.7, art: true, ink: "fill" }
    );
  for (const [x, y, h] of [
    [120, 610, 150],
    [186, 560, 200],
    [250, 520, 130],
  ])
    ga_pine(f, x, y, h, 0.36);
  f.lay(
    (c) => {
      rr(c, 424, 112, 502, 152, 16);
      c.fill();
    },
    EDGE(0.4, 0.16, 12)
  );
  ga_math(f, ["y ≤ ", ["1", "2"], "x + 1"], 675, 216, 102);
}
Object.assign(SKILLS, {
  ga_linone: {
    name: "Linear equations in one variable",
    domain: "Algebra",
    art: ga_linone,
    c: [520, 254],
    start: [520, 254],
  },
  ga_nsol: {
    name: "Number of solutions to a linear equation",
    domain: "Algebra",
    art: ga_nsol,
    c: [520, 610],
    start: [561, 275],
  },
  ga_linword: {
    name: "Linear equation word problems",
    domain: "Algebra",
    art: ga_linword,
    c: [196, 764],
    start: [150, 792],
  },
  ga_lingraph: {
    name: "Graphs of linear equations",
    domain: "Algebra",
    art: ga_lingraph,
    c: [396, 386],
    start: [396, 386],
  },
  ga_parper: {
    name: "Parallel and perpendicular lines",
    domain: "Algebra",
    art: ga_parper,
    c: [520, 587],
    start: [348, 501],
  },
  ga_linfun: {
    name: "Linear functions",
    domain: "Algebra",
    art: ga_linfun,
    c: [408, 600],
    start: [648, 908],
  },
  ga_sys: {
    name: "Systems of linear equations",
    domain: "Algebra",
    art: ga_sys,
    c: [646, 404],
    start: [160, 890],
  },
  ga_sysword: {
    name: "Systems of linear equations word problems",
    domain: "Algebra",
    art: ga_sysword,
    c: [540, 236],
    start: [226, 1080],
  },
  ga_ineq: {
    name: "Linear inequalities",
    domain: "Algebra",
    art: ga_ineq,
    c: [360, 530],
    start: [100, 658],
  },
});
