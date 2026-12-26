// Reading and writing cards. Each picture works the way its skill does.
const rw_on = (f, base, h, w, d, o = {}) =>
  f.lay(
    (c) => {
      inField(c);
      d(c);
    },
    EDGE(base, h, w, o)
  );
const rw_ln = (f, base, w, d, o = {}) =>
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = w;
      d(c);
    },
    { h: 0.26, w: w / 2, mode: "over", base, art: true, ink: "fill", ...o }
  );
const rw_cut = (f, h, w, d, o = {}) =>
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = w;
      d(c);
    },
    { h, w: w / 2, mode: "cut", eng: true, ...o }
  );
const rw_dot = (c, x, y, r) => {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
};
const rw_in = (c, x, y, a, s, d) => {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, s);
  d(c);
  c.restore();
};
/** lean a flat shape: a real slope, so the light falls on each face differently */
function rw_tilt(f, d, gx, gy, X, Y) {
  cx.save();
  cx.clearRect(0, 0, W, H);
  cx.fillStyle = cx.strokeStyle = "#fff";
  inField(cx);
  d(cx);
  cx.restore();
  const px = cx.getImageData(0, 0, W, H).data;
  for (let y = FY0; y < FY1; y++)
    for (let x = FX0; x < FX1; x++) {
      const a = px[(y * W + x) * 4 + 3];
      if (a > 127) f.h[y * W + x] += gx * (x - X) + gy * (y - Y);
    }
}
const rw_mid = (ps) =>
  ps.reduce((m, p) => [m[0] + p[0] / ps.length, m[1] + p[1] / ps.length], [0, 0]);
function rw_face(f, ps, base, gx, gy, o = {}) {
  const d = (c) => {
    poly(c, ps);
    c.fill();
  };
  rw_on(f, base, 0.03, 4, d, o);
  rw_tilt(f, d, gx, gy, ...(o.at || rw_mid(ps)));
}
const rw_q = (a, b, c, t) => [
  (1 - t) ** 2 * a[0] + 2 * t * (1 - t) * b[0] + t * t * c[0],
  (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * b[1] + t * t * c[1],
];
const rw_text = (f, t, x, y, s, o = {}, how = {}) =>
  f.lay(
    (c) => {
      c.font = `${o.it ? "italic " : ""}${o.wt || 600} ${s}px ${o.stix ? "Stix" : "Hanken"}`;
      c.textAlign = "center";
      if (o.ls) c.letterSpacing = o.ls + "px";
      c.save();
      c.translate(x, y);
      c.rotate(o.a || 0);
      c.fillText(t, 0, 0);
      if (o.stix) {
        c.lineWidth = 1.8;
        c.strokeText(t, 0, 0);
      }
      c.restore();
    },
    { h: 0.3, w: 5, ink: "fill", art: true, ...how }
  );

/** blades of grass, each tapering to its tip */
const rw_grass = (f, x0, x1, y0, y1, n, base, tall = 34) => {
  for (let k = 0; k < 3; k++)
    rw_on(
      f,
      base + k * 0.03,
      0.12,
      4,
      (c) => {
        for (let i = 0; i < n / 3; i++) {
          const x = ran(x0, x1),
            y = y0 + ((y1 - y0) * (k + rnd())) / 3,
            h = tall * ran(0.6, 1.25),
            q = ran(-13, 13);
          c.beginPath();
          c.moveTo(x - 4.5, y + 4);
          c.quadraticCurveTo(x - 3 + q * 0.2, y - h * 0.5, x + q, y - h);
          c.quadraticCurveTo(x + 4 + q * 0.3, y - h * 0.4, x + 4.5, y + 4);
          c.fill();
        }
      },
      k ? { ink: null } : { inkW: 1.6 }
    );
};

/* ---- Central ideas: a great tent, and the one pole every rope and seam runs to ---- */
function rw_central(f) {
  const X = 520,
    E = 612,
    RX = 300,
    RY = 46,
    TOP = 214,
    G = 1000;
  seed = 19;
  hills(f, [
    [
      [
        [60, 800],
        [170, 742],
        [290, 790],
        [420, 760],
        [640, 752],
        [780, 790],
        [890, 738],
        [980, 780],
      ],
      0,
      null,
    ],
  ]);
  rw_on(f, 0.05, 0.1, 40, (c) => {
    c.beginPath();
    c.moveTo(60, 900);
    c.quadraticCurveTo(520, 846, 980, 900);
    c.lineTo(980, 1130);
    c.lineTo(60, 1130);
    c.fill();
  });
  // the ropes, all from the head of the pole
  const ends = [
    [116, 806],
    [124, 884],
    [140, 968],
  ];
  for (const s of [-1, 1])
    ends.forEach(([x, y]) => {
      const e = [X + s * (X - x), y];
      rw_ln(f, 0.2, 9, (c) => stroke(c, 9, [[X, TOP - 34], e]));
      rw_on(f, 0.24, 0.2, 7, (c) => {
        poly(c, [
          [e[0] - s * 4, y - 30],
          [e[0] + s * 15, y - 26],
          [e[0] + s * 8, y + 30],
          [e[0] - s * 6, y + 28],
        ]);
        c.fill();
      });
    });
  // inside: the back wall, its seams, the floor
  rw_on(f, 0.02, 0.03, 6, (c) => {
    c.beginPath();
    c.moveTo(X - RX + 14, E);
    c.lineTo(X - RX + 6, G - 10);
    c.quadraticCurveTo(X, G + 34, X + RX - 6, G - 10);
    c.lineTo(X + RX - 14, E);
    c.fill();
  });
  rw_cut(f, 0.05, 4, (c) => {
    for (let i = -5; i <= 5; i++)
      stroke(c, 4, [
        [X + i * 30, E],
        [X + i * 40, 900],
      ]);
  });
  rw_on(f, 0.08, 0.06, 10, (c) => {
    c.beginPath();
    c.ellipse(X, 950, 262, 56, 0, 0, 7);
    c.fill();
  });
  rw_cut(
    f,
    0.06,
    5,
    (c) => {
      for (const k of [0.8, 0.56]) {
        c.beginPath();
        c.ellipse(X, 950, 262 * k, 56 * k, 0, 0, 7);
        c.stroke();
      }
    },
    { ink: "fill" }
  );
  // the pole
  rw_on(f, 0.2, 0.2, 14, (c) => {
    c.beginPath();
    c.ellipse(X, 958, 62, 20, 0, 0, 7);
    c.fill();
  });
  rw_ln(
    f,
    0.28,
    40,
    (c) => {
      c.lineCap = "butt";
      stroke(c, 40, [
        [X, E - 20],
        [X, 956],
      ]);
    },
    { h: 0.4 }
  );
  rw_cut(f, 0.12, 5, (c) => {
    for (const y of [700, 712, 820, 832, 926])
      stroke(c, 5, [
        [X - 20, y],
        [X + 20, y],
      ]);
  });
  // the walls, drawn aside
  for (const s of [-1, 1]) {
    const m = (x) => X + s * x,
      wall = (c) => {
        c.beginPath();
        c.moveTo(m(26), E + 20);
        c.bezierCurveTo(m(60), 780, m(150), 800, m(196), 842);
        c.bezierCurveTo(m(150), 890, m(150), 960, m(140), G + 16);
        c.quadraticCurveTo(m(230), G + 8, m(RX + 12), G - 16);
        c.lineTo(m(RX - 6), E);
        c.closePath();
      };
    rw_on(f, 0.24, 0.2, 24, (c) => {
      wall(c);
      c.fill();
    });
    rw_cut(f, 0.12, 9, (c) => {
      wall(c);
      c.clip();
      for (let i = 1; i < 6; i++) {
        c.beginPath();
        c.moveTo(m(26 + i * 44), E);
        c.quadraticCurveTo(m(100 + i * 36), 780, m(200 + i * 14), 842);
        c.quadraticCurveTo(m(150 + i * 27), 900, m(142 + i * 29), G + 20);
        c.stroke();
      }
    });
    rw_ln(f, 0.42, 17, (c) => {
      c.beginPath();
      c.moveTo(m(184), 836);
      c.quadraticCurveTo(m(240), 862, m(RX + 4), 834);
      c.stroke();
    });
  }
  // the roof: each strip of canvas billows between its seams
  const n = 11,
    at = (i) => {
      const q = ((i / n) * 180 - 90) * RAD;
      return [X + RX * Math.sin(q), E + RY * Math.cos(q)];
    },
    ctl = (i) => {
      const [x] = at(i);
      return [X + (x - X) * 0.2, 470 + 20 * Math.cos(((i / n) * 180 - 90) * RAD)];
    },
    head = (i) => [X + ((i / n) * 2 - 1) * 24, TOP];
  for (let i = 0; i < n; i++) {
    rw_on(
      f,
      0.4 + (i % 2) * 0.05,
      0.16,
      22,
      (c) => {
        c.beginPath();
        c.moveTo(...head(i));
        c.quadraticCurveTo(...ctl(i), ...at(i));
        const a = at(i),
          b = at(i + 1);
        c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3, ...b);
        c.quadraticCurveTo(...ctl(i + 1), ...head(i + 1));
        c.fill();
      },
      { inkW: 3.4 }
    );
    if (i % 2)
      rw_cut(f, 0.06, 4, (c) => {
        for (let k = 1; k < 20; k++) {
          const t = 0.2 + (k / 20) ** 0.8 * 0.8;
          stroke(c, 4, [
            rw_q(head(i), ctl(i), at(i), t),
            rw_q(head(i + 1), ctl(i + 1), at(i + 1), t),
          ]);
        }
      });
    rw_on(
      f,
      0.52,
      0.14,
      12,
      (c) => {
        const a = at(i),
          b = at(i + 1),
          h = 20 + (32 * Math.abs(b[0] - a[0])) / 84;
        c.beginPath();
        c.moveTo(a[0], a[1] - 6);
        c.lineTo(a[0], a[1] + 16);
        c.bezierCurveTo(
          a[0] + (b[0] - a[0]) * 0.1,
          a[1] + 16 + h,
          b[0] - (b[0] - a[0]) * 0.1,
          b[1] + 16 + h,
          b[0],
          b[1] + 16
        );
        c.lineTo(b[0], b[1] - 6);
        c.closePath();
        c.fill();
      },
      { ink: i % 2 ? "fill" : "edge" }
    );
  }
  // the pole's head, above it all
  rw_ln(
    f,
    0.5,
    22,
    (c) => {
      c.lineCap = "butt";
      stroke(c, 22, [
        [X, TOP + 6],
        [X, 116],
      ]);
    },
    { h: 0.3 }
  );
  rw_on(
    f,
    0.6,
    0.2,
    9,
    (c) => {
      rr(c, X - 36, TOP - 14, 72, 26, 8);
      c.fill();
    },
    { ink: "fill" }
  );
  rw_on(
    f,
    0.6,
    0.2,
    9,
    (c) => {
      rr(c, X - 24, TOP - 46, 48, 20, 8);
      c.fill();
    },
    { ink: "fill" }
  );
  rw_on(
    f,
    0.4,
    0.14,
    14,
    (c) => {
      c.beginPath();
      c.moveTo(X + 11, 108);
      c.bezierCurveTo(X + 60, 88, X + 100, 134, X + 168, 116);
      c.bezierCurveTo(X + 120, 146, X + 60, 146, X + 11, 164);
      c.fill();
    },
    { ink: "fill" }
  );
  rw_grass(f, 74, 966, 1050, 1096, 150, 0.2);
}

/* ---- Textual evidence, quotations: a flower mounted just as it was found, between quotation marks ---- */
function rw_quote(f) {
  const FX = 616,
    FY = 424,
    F = [FX, FY],
    S1 = [560, 720],
    S2 = [286, 1030],
    at = (t) => rw_q(F, S1, S2, t);
  const mark = (c) => {
    c.beginPath();
    c.moveTo(56, -8);
    c.bezierCurveTo(68, 70, 26, 128, -46, 146);
    c.bezierCurveTo(-6, 112, 10, 84, 4, 56);
    c.arc(0, 0, 56, Math.PI / 2 - 0.05, -0.12, false);
    c.closePath();
    c.fill();
  };
  // leaves
  const leaf = (x, y, a, L, B, base) => {
    const sh = (c) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(L * 0.22, -B, L * 0.62, -B * 0.96, L, 0);
      c.bezierCurveTo(L * 0.62, B * 0.8, L * 0.26, B * 0.86, 0, 0);
    };
    rw_on(f, base, 0.2, 28, (c) =>
      rw_in(c, x, y, a, 1, (q) => {
        sh(q);
        q.fill();
      })
    );
    rw_cut(f, 0.1, 4.4, (c) =>
      rw_in(c, x, y, a, 1, (q) => {
        sh(q);
        q.clip();
        stroke(q, 6, [
          [0, 0],
          [L * 0.97, 0],
        ]);
        for (let i = 1; i < 8; i++)
          for (const s of [-1, 1]) {
            q.lineWidth = 3.6;
            q.beginPath();
            q.moveTo(L * i * 0.115, 0);
            q.quadraticCurveTo(
              L * (i * 0.115 + 0.09),
              s * B * 0.36,
              L * (i * 0.115 + 0.2),
              s * B * 0.8
            );
            q.stroke();
          }
      })
    );
  };
  leaf(...at(0.5), 2.5, 226, 58, 0.14);
  leaf(...at(0.62), 0.12, 220, 58, 0.14);
  leaf(...at(0.78), 3.3, 156, 42, 0.14);
  // a bud on its own stalk
  const bs = at(0.4),
    bd = [306, 520];
  rw_ln(f, 0.2, 12, (c) => {
    c.beginPath();
    c.moveTo(...bs);
    c.quadraticCurveTo(420, 690, ...bd);
    c.stroke();
  });
  for (const [a, w, h, b] of [
    [-0.9, 24, 84, 0.22],
    [0.3, 24, 84, 0.22],
    [-0.3, 30, 96, 0.3],
  ])
    rw_on(f, b, 0.22, 16, (c) =>
      rw_in(c, bd[0], bd[1], a, 1, (q) => {
        q.beginPath();
        q.moveTo(0, 14);
        q.bezierCurveTo(-w * 1.3, -h * 0.3, -w * 0.7, -h * 0.8, 0, -h);
        q.bezierCurveTo(w * 0.7, -h * 0.8, w * 1.3, -h * 0.3, 0, 14);
        q.fill();
      })
    );
  rw_on(f, 0.4, 0.18, 10, (c) =>
    rw_in(c, bd[0], bd[1], -0.3, 1, (q) => {
      q.beginPath();
      q.moveTo(-30, -22);
      q.lineTo(-14, -34);
      q.lineTo(0, -18);
      q.lineTo(14, -34);
      q.lineTo(30, -22);
      q.quadraticCurveTo(24, 20, 0, 22);
      q.quadraticCurveTo(-24, 20, -30, -22);
      q.fill();
    })
  );
  rw_ln(
    f,
    0.24,
    18,
    (c) => {
      c.beginPath();
      for (let i = 0; i <= 40; i++) c.lineTo(...at(i / 40));
      c.stroke();
    },
    { h: 0.3 }
  );
  // the flower: eight petals, notched at the tip, then its eye of florets set by the golden angle
  const petal = (c, s) => {
    c.beginPath();
    c.moveTo(-15, 24);
    c.bezierCurveTo(-32, 100, -92, 132, -74, 214);
    c.quadraticCurveTo(-60, 232, -46, 220);
    c.quadraticCurveTo(-34, 246, -14, 230);
    c.quadraticCurveTo(0, 250, 14, 230);
    c.quadraticCurveTo(34, 246, 46, 220);
    c.quadraticCurveTo(60, 232, 74, 214);
    c.bezierCurveTo(92, 132, 32, 100, 15, 24);
    c.closePath();
  };
  for (const o of [0, 1])
    for (let k = 0; k < 4; k++) {
      const a = 0.2 + (k * 2 + o) * 45 * RAD;
      rw_on(
        f,
        0.24 + o * 0.14,
        0.2,
        34,
        (c) =>
          rw_in(c, FX, FY, a, 1.06, (q) => {
            petal(q);
            q.fill();
          }),
        { inkW: 3.6 }
      );
      rw_cut(f, 0.09, 4.4, (c) =>
        rw_in(c, FX, FY, a, 1.06, (q) => {
          petal(q);
          q.clip();
          for (let i = -3; i <= 3; i++) {
            q.beginPath();
            q.moveTo(i * 4, 40);
            q.quadraticCurveTo(i * 17, 130, i * 19, 206 - Math.abs(i) * 5);
            q.stroke();
          }
        })
      );
    }
  rw_on(f, 0.5, 0.16, 26, (c) => rw_dot(c, FX, FY, 60));
  rw_on(
    f,
    0.6,
    0.18,
    5.5,
    (c) => {
      for (let i = 0; i < 62; i++) {
        const r = 7 * Math.sqrt(i),
          a = i * 2.39996;
        rw_dot(c, FX + r * Math.cos(a), FY + r * Math.sin(a), 5.6);
      }
    },
    { ink: "fill" }
  );
  // the slips that hold a specimen to its sheet
  for (const t of [0.52, 0.9]) {
    const p = at(t),
      q = at(t + 0.01),
      a = Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2;
    rw_on(f, 0.44, 0.1, 6, (c) =>
      rw_in(c, ...p, a, 1, (k) => {
        rr(k, -64, -15, 128, 30, 3);
        k.fill();
      })
    );
    rw_cut(f, 0.06, 4, (c) =>
      rw_in(c, ...p, a, 1, (k) => {
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++)
            stroke(k, 3.5, [
              [s * (30 + i * 10), -9],
              [s * (30 + i * 10), 9],
            ]);
      })
    );
  }
  // the marks
  f.lay(
    (c) => {
      for (const x of [196, 344]) rw_in(c, x, 290, Math.PI, 1.22, mark);
      for (const x of [706, 858]) rw_in(c, x, 866, 0, 1.22, mark);
    },
    { h: 0.44, w: 30, mode: "over", base: 0.24, art: true, ink: "fill" }
  );
}

/* ---- Textual evidence, research: the claim and the finding, weighed level ---- */
function rw_research(f) {
  const X = 520,
    BY = 268,
    A = 266,
    PY = 770,
    RX = 156,
    R =
      (x, y, w, h, r = 4) =>
      (c) => {
        rr(c, x, y, w, h, r);
        c.fill();
      };
  // the stand: three steps, a turned column
  [
    [290, 1012, 460, 50],
    [336, 970, 368, 44],
    [390, 934, 260, 38],
  ].forEach((q, i) => rw_on(f, 0.2 + 0.06 * i, 0.18, 10, R(...q, 8)));
  const prof = [
    [934, 74],
    [900, 60],
    [884, 34],
    [860, 30],
    [846, 46],
    [830, 46],
    [816, 28],
    [640, 21],
    [500, 18],
    [484, 34],
    [468, 34],
    [454, 18],
    [360, 15],
    [330, 15],
  ];
  const col = (c) => {
    poly(c, [
      ...prof.map(([y, w]) => [X + w, y]),
      ...[...prof].reverse().map(([y, w]) => [X - w, y]),
    ]);
  };
  rw_on(f, 0.24, 0.42, 26, (c) => {
    col(c);
    c.fill();
  });
  rw_cut(f, 0.09, 5, (c) => {
    for (const x of [-9, 0, 9])
      stroke(c, 4, [
        [X + x, 800],
        [X + x * 0.8, 520],
      ]);
  });
  // the plate its pointer reads against: level is the long mark
  rw_on(f, 0.3, 0.1, 7, (c) => {
    c.beginPath();
    c.arc(X, BY, 236, 62 * RAD, 118 * RAD);
    c.arc(X, BY, 184, 118 * RAD, 62 * RAD, true);
    c.closePath();
    c.fill();
  });
  rw_cut(
    f,
    0.14,
    5,
    (c) => {
      for (let i = -6; i <= 6; i++) {
        const q = 90 * RAD + i * 4.2 * RAD,
          r = i === 0 ? 192 : i % 3 ? 212 : 203;
        stroke(c, i === 0 ? 8 : 5, [
          [X + r * Math.cos(q), BY + r * Math.sin(q)],
          [X + 229 * Math.cos(q), BY + 229 * Math.sin(q)],
        ]);
      }
    },
    { ink: "fill" }
  );
  // the beam, level
  const beam = (c) => {
    c.beginPath();
    c.moveTo(X - A - 16, BY - 8);
    c.quadraticCurveTo(X - 120, BY - 22, X, BY - 58);
    c.quadraticCurveTo(X + 120, BY - 22, X + A + 16, BY - 8);
    c.quadraticCurveTo(X + A + 26, BY + 2, X + A + 16, BY + 12);
    c.quadraticCurveTo(X + 120, BY + 12, X, BY + 34);
    c.quadraticCurveTo(X - 120, BY + 12, X - A - 16, BY + 12);
    c.quadraticCurveTo(X - A - 26, BY + 2, X - A - 16, BY - 8);
    c.closePath();
  };
  rw_on(
    f,
    0.46,
    0.28,
    18,
    (c) => {
      beam(c);
      c.fill();
    },
    { ink: "fill" }
  );
  rw_cut(f, 0.2, 14, (c) => {
    for (const s of [-1, 1])
      for (const [a, b, w] of [
        [56, 118, 26],
        [132, 186, 15],
      ]) {
        c.beginPath();
        c.moveTo(X + s * a, BY - w * 0.9);
        c.lineTo(X + s * b, BY - w * 0.42);
        c.lineTo(X + s * b, BY + w * 0.2);
        c.lineTo(X + s * a, BY + w * 0.36);
        c.closePath();
        c.fill();
      }
  });
  rw_on(
    f,
    0.6,
    0.16,
    7,
    (c) => {
      c.beginPath();
      c.moveTo(X - 10, BY);
      c.lineTo(X - 3, BY + 204);
      c.lineTo(X + 3, BY + 204);
      c.lineTo(X + 10, BY);
      c.fill();
    },
    { ink: "fill" }
  );
  rw_on(f, 0.66, 0.24, 22, (c) => rw_dot(c, X, BY - 10, 32));
  rw_cut(f, 0.14, 6, (c) => {
    c.beginPath();
    c.arc(X, BY - 10, 15, 0, 7);
    c.stroke();
  });
  rw_on(f, 0.5, 0.24, 13, (c) => {
    c.beginPath();
    c.moveTo(X - 12, BY - 54);
    c.bezierCurveTo(X - 40, BY - 92, X - 16, BY - 112, X, BY - 146);
    c.bezierCurveTo(X + 16, BY - 112, X + 40, BY - 92, X + 12, BY - 54);
    c.fill();
  });
  for (const s of [-1, 1]) {
    const x = X + s * A,
      hook = BY + 56;
    // chains: real links, one flat, one on its edge
    const chain = (p, q, n, base) => {
      for (const o of [0, 1])
        f.lay(
          (c) => {
            const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
            for (let i = o; i < n; i += 2) {
              const t = (i + 0.5) / n;
              c.save();
              c.translate(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t);
              c.rotate(a);
              c.lineWidth = 5;
              if (o)
                stroke(c, 7, [
                  [-9, 0],
                  [9, 0],
                ]);
              else {
                c.beginPath();
                c.ellipse(0, 0, 13, 7.5, 0, 0, 7);
                c.stroke();
              }
              c.restore();
            }
          },
          { h: 0.2, w: 3, mode: "over", base: base + o * 0.04, art: true, ink: "fill" }
        );
    };
    chain([x, hook], [x, PY - 40], 21, 0.1);
    rw_on(f, 0.24, 0.05, 20, (c) => {
      c.beginPath();
      c.ellipse(x, PY, RX, 34, 0, 0, 7);
      c.fill();
    });
    if (s < 0) {
      // the claim: a founder's weight
      rw_on(f, 0.4, 0.34, 44, (c) => {
        c.beginPath();
        c.moveTo(x - 74, PY + 8);
        c.bezierCurveTo(x - 78, PY - 40, x - 84, PY - 104, x - 60, PY - 122);
        c.quadraticCurveTo(x - 20, PY - 134, x - 18, PY - 152);
        c.lineTo(x + 18, PY - 152);
        c.quadraticCurveTo(x + 20, PY - 134, x + 60, PY - 122);
        c.bezierCurveTo(x + 84, PY - 104, x + 78, PY - 40, x + 74, PY + 8);
        c.quadraticCurveTo(x, PY + 24, x - 74, PY + 8);
        c.fill();
      });
      rw_on(f, 0.44, 0.34, 24, (c) => rw_dot(c, x, PY - 172, 27));
      rw_cut(f, 0.1, 6, (c) => {
        c.beginPath();
        c.moveTo(x - 72, PY - 14);
        c.quadraticCurveTo(x, PY + 2, x + 72, PY - 14);
        c.stroke();
      });
      rw_text(f, "claim", x, PY - 44, 50, { wt: 680 }, { h: 0.2, w: 4 });
    } else {
      const y0 = PY + 12,
        fl = (c) => {
          c.beginPath();
          c.moveTo(x - 24, y0 - 246);
          c.lineTo(x - 24, y0 - 172);
          c.lineTo(x - 88, y0 - 30);
          c.quadraticCurveTo(x - 94, y0, x - 66, y0 + 2);
          c.quadraticCurveTo(x, y0 + 12, x + 66, y0 + 2);
          c.quadraticCurveTo(x + 94, y0, x + 88, y0 - 30);
          c.lineTo(x + 24, y0 - 172);
          c.lineTo(x + 24, y0 - 246);
          c.closePath();
        };
      rw_on(f, 0.36, 0.08, 9, (c) => {
        fl(c);
        c.fill();
      });
      f.lay(
        (c) => {
          fl(c);
          c.clip();
          c.beginPath();
          c.rect(x - 110, y0 - 104, 220, 140);
          c.fill();
        },
        { h: 0.18, w: 12, art: true, ink: "edge" }
      );
      rw_ln(
        f,
        0.44,
        10,
        (c) => {
          fl(c);
          c.stroke();
        },
        { h: 0.24 }
      );
      rw_ln(f, 0.5, 15, (c) =>
        stroke(c, 15, [
          [x - 32, y0 - 250],
          [x + 32, y0 - 250],
        ])
      );
      rw_ln(
        f,
        0.5,
        5,
        (c) => {
          for (const [bx, by, r] of [
            [-14, 130, 8],
            [12, 152, 6],
            [-2, 186, 7],
            [8, 214, 5],
          ]) {
            c.beginPath();
            c.arc(x + bx, y0 - by, r, 0, 7);
            c.stroke();
          }
        },
        { h: 0.12 }
      );
      rw_text(f, "data", x, y0 - 34, 52, { wt: 680 }, { h: 0.18, w: 4 });
    }
    // the pan's near lip and bowl
    rw_on(f, 0.44, 0.24, 30, (c) => {
      c.beginPath();
      c.moveTo(x - RX, PY);
      c.bezierCurveTo(x - RX * 0.8, PY + 40, x + RX * 0.8, PY + 40, x + RX, PY);
      c.bezierCurveTo(x + RX * 0.86, PY + 92, x + 60, PY + 104, x, PY + 104);
      c.bezierCurveTo(x - 60, PY + 104, x - RX * 0.86, PY + 92, x - RX, PY);
      c.fill();
    });
    rw_ln(
      f,
      0.56,
      11,
      (c) => {
        c.beginPath();
        c.moveTo(x - RX, PY);
        c.bezierCurveTo(x - RX * 0.8, PY + 40, x + RX * 0.8, PY + 40, x + RX, PY);
        c.stroke();
      },
      { h: 0.18 }
    );
    for (const e of [-1, 1]) chain([x + e * 3, hook], [x + e * (RX - 6), PY - 2], 23, 0.5);
    rw_ln(f, 0.56, 9, (c) => {
      c.beginPath();
      c.arc(x, BY + 32, 21, 0, 7);
      c.stroke();
    });
    rw_on(f, 0.6, 0.18, 12, (c) => rw_dot(c, x, hook, 13));
  }
}

/* ---- Quantitative evidence, tables: a chest of drawers, each at its own row and column, one drawn open ---- */
function rw_tables(f) {
  const x0 = 252,
    y0 = 286,
    cw = 160,
    ch = 138,
    data = [
      [14, 32, 27, 9],
      [18, 35, 30, 11],
      [16, 41, 48, 12],
      [21, 44, 36, 15],
      [23, 47, 39, 17],
    ],
    R =
      (x, y, w, h, r = 6) =>
      (c) => {
        rr(c, x, y, w, h, r);
        c.fill();
      };
  rw_on(f, 0.14, 0.14, 10, R(120, 190, 800, 812, 8)); // the case
  rw_on(f, 0.3, 0.2, 12, R(96, 126, 848, 34, 8));
  rw_on(f, 0.26, 0.16, 10, R(110, 158, 820, 26, 5));
  rw_on(f, 0.3, 0.18, 12, R(100, 990, 840, 40, 6));
  for (const x of [120, 850])
    rw_on(f, 0.2, 0.2, 14, (c) => {
      c.beginPath();
      c.moveTo(x, 1028);
      c.lineTo(x + 70, 1028);
      c.quadraticCurveTo(x + 66, 1060, x + 52, 1076);
      c.lineTo(x + 18, 1076);
      c.quadraticCurveTo(x + 4, 1060, x, 1028);
      c.fill();
    });
  ["spring", "summer", "fall", "winter"].forEach((t, i) =>
    rw_text(f, t, x0 + cw * (i + 0.5), 252, 41, { wt: 640 }, { h: 0.2, w: 4 })
  );
  range(5).forEach((r) =>
    rw_text(f, String(2021 + r), 190, y0 + ch * (r + 0.5) + 14, 42, { wt: 640 }, { h: 0.2, w: 4 })
  );
  rw_cut(
    f,
    0.12,
    6,
    (c) => {
      stroke(c, 6, [
        [132, y0 - 12],
        [908, y0 - 12],
      ]);
      stroke(c, 6, [
        [x0 - 10, 204],
        [x0 - 10, 976],
      ]);
    },
    { ink: "fill" }
  );
  const C = 2,
    Q = 2,
    front = (x, y, w, h, n, base, hot) => {
      rw_on(f, base, 0.16, 11, R(x, y, w, h, 7), { inkW: hot ? 4 : 2.4 });
      rw_cut(f, 0.05, 3, (c) => c.strokeRect(x + 13, y + 13, w - 26, h - 26));
      rw_on(
        f,
        base + 0.14,
        0.09,
        6,
        R(x + w * 0.2, y + h * 0.2, w * 0.6, h * 0.42, 5),
        hot ? { inkW: 4 } : {}
      );
      rw_text(
        f,
        n,
        x + w / 2,
        y + h * (hot ? 0.55 : 0.535),
        h * (hot ? 0.4 : 0.35),
        { wt: 640 },
        { h: 0.12, w: 3.4 }
      );
      rw_on(f, base + 0.2, 0.26, h * 0.1, (c) => rw_dot(c, x + w / 2, y + h * 0.8, h * 0.1));
    };
  data.forEach((row, r) =>
    row.forEach((n, i) => {
      if (r !== Q || i !== C)
        front(x0 + i * cw + 6, y0 + r * ch + 6, cw - 12, ch - 12, n, 0.2, false);
    })
  );
  // the open one: the dark slot, the drawer's inside running out towards us, its front
  const X = x0 + C * cw + 6,
    Y = y0 + Q * ch + 6,
    w = cw - 12,
    fx = X - 28,
    fy = Y + 92,
    fw = w + 56,
    fh = 172;
  rw_on(f, 0.0, 0.02, 4, R(X, Y, w, ch - 12, 4));
  rw_on(f, 0.16, 0.05, 6, (c) => {
    poly(c, [
      [X + 6, Y + 26],
      [X + w - 6, Y + 26],
      [fx + fw - 6, fy + 4],
      [fx + 6, fy + 4],
    ]);
    c.fill();
  });
  for (const s of [0, 1])
    rw_on(
      f,
      0.4,
      0.12,
      6,
      (c) => {
        const a = s ? X + w - 6 : X + 6,
          b = s ? fx + fw - 4 : fx + 4,
          d = s ? -14 : 14;
        poly(c, [
          [a, Y + 26],
          [a + d * 0.7, Y + 26],
          [b + d, fy + 4],
          [b, fy + 4],
        ]);
        c.fill();
      },
      { ink: "fill" }
    );
  seed = 12;
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 5; i++)
      rw_on(
        f,
        0.22 + k * 0.05,
        0.2,
        14,
        (c) =>
          rw_dot(c, X + 26 + i * 26 + (k % 2) * 8 - k * 4 + ran(-3, 3), Y + 46 + k * 19, 13 + k),
        { inkW: 1.8 }
      );
  front(fx, fy, fw, fh, data[Q][C], 0.56, true);
}

/* ---- Quantitative evidence, graphs: a range of mountains that is also the line on a graph ---- */
function rw_graphs(f) {
  const O = [178, 966],
    P = [
      [178, 800],
      [268, 676],
      [352, 742],
      [452, 520],
      [530, 604],
      [652, 300],
      [746, 520],
      [820, 452],
      [906, 622],
    ];
  seed = 8;
  rw_cut(f, 0.07, 4, (c) => {
    for (let i = 1; i <= 8; i++)
      stroke(c, 4, [
        [O[0] + i * 91, 130],
        [O[0] + i * 91, O[1]],
      ]);
    for (let i = 1; i <= 8; i++)
      stroke(c, 4, [
        [O[0], O[1] - i * 97],
        [936, O[1] - i * 97],
      ]);
  });
  // each mountain is a real one: a spine that wanders down, spurs off it, faces between them; the nearer stand in front
  const foot = O[1] + 4,
    under = (c) => {
      poly(c, [...P, [906, O[1]], O]);
    },
    bank = (a, b, y) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  for (const [p, l, r, zig] of [
    [5, 4, 6, 26],
    [3, 2, 4, 20],
    [7, 6, 8, 18],
    [1, 0, 2, 13],
  ]) {
    const [x, y] = P[p],
      h = foot - y,
      rows = 6,
      lv = range(rows + 1).map((i) => (i / rows) ** 1.25),
      V = lv.map((u, i) => {
        const yy = y + h * u,
          xl = bank(P[p], P[l], yy),
          xr = bank(P[p], P[r], yy),
          sx = x + (i ? (i % 2 ? 1 : -1) * zig * (0.4 + u) + (xl + xr - 2 * x) * 0.16 : 0),
          g = (a, k, z) => [
            a[0] + (a[1] - a[0]) * k + ran(-7, 7) * (i ? 1 : 0),
            yy + ran(-0.05, 0.05) * h * (i && i < rows ? 1 : 0),
            z,
          ];
        return i
          ? [
              [xl, yy, 0.16],
              g([xl, sx], 0.36 + ran(-0.08, 0.08), 0.2 + ran(0, 0.07)),
              g([xl, sx], 0.72 + ran(-0.07, 0.07), i % 2 ? 0.44 : 0.27),
              [sx, yy, 0.52 + 0.05 * (i % 2)],
              g([sx, xr], 0.3 + ran(-0.07, 0.07), i % 2 ? 0.26 : 0.42),
              g([sx, xr], 0.66 + ran(-0.08, 0.08), 0.2 + ran(0, 0.07)),
              [xr, yy, 0.16],
            ]
          : Array(7).fill([x, y, 0.5]);
      });
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < 6; j++) {
        const a = V[i][j],
          b = V[i][j + 1],
          c1 = V[i + 1][j + 1],
          d = V[i + 1][j];
        ((i + j) % 2
          ? [
              [a, b, d],
              [b, c1, d],
            ]
          : [
              [a, b, c1],
              [a, c1, d],
            ]
        ).forEach((t) => rw_tri(f, ...t, { ink: 0, clip: under }));
      }
    rw_ln(
      f,
      0,
      5,
      (c) => {
        under(c);
        c.clip();
        stroke(
          c,
          5,
          V.map((v) => v[3])
        );
      },
      { mode: "add", h: 0.03 }
    );
    rw_ln(
      f,
      0,
      3,
      (c) => {
        under(c);
        c.clip();
        stroke(c, 3, [[P[p][0], P[p][1]], V[rows][0]]);
        stroke(c, 3, [[P[p][0], P[p][1]], V[rows][6]]);
        for (const j of [2, 4])
          stroke(
            c,
            3,
            V.slice(1).map((v) => v[j])
          );
      },
      { mode: "add", h: 0.02 }
    );
  }
  // down to one axis, across to the other
  rw_ln(
    f,
    0.36,
    7,
    (c) => {
      c.setLineDash([17, 17]);
      stroke(c, 7, [
        [620, 300],
        [O[0], 300],
      ]);
    },
    { h: 0.18 }
  );
  rw_ln(f, 0.5, 13, (c) => {
    stroke(c, 13, [
      [O[0], O[1]],
      [O[0], 146],
    ]);
    stroke(c, 13, [
      [O[0], O[1]],
      [924, O[1]],
    ]);
    arrowAt(c, O[0], 134, -Math.PI / 2, 1.3);
    arrowAt(c, 934, O[1], 0, 1.3);
    for (let i = 1; i <= 7; i++)
      stroke(c, 8, [
        [O[0] - 16, O[1] - i * 97],
        [O[0], O[1] - i * 97],
      ]);
    for (let i = 1; i <= 7; i++)
      stroke(c, 8, [
        [O[0] + i * 91, O[1]],
        [O[0] + i * 91, O[1] + 16],
      ]);
  });
  rw_ln(f, 0.54, 22, (c) => stroke(c, 22, P), { h: 0.34 });
  rw_on(f, 0.7, 0.24, 18, (c) => P.forEach(([x, y]) => rw_dot(c, x, y, 21)), { ink: "fill" });
  // the flag on the highest
  rw_ln(f, 0.7, 11, (c) =>
    stroke(c, 11, [
      [652, 290],
      [652, 128],
    ])
  );
  rw_on(
    f,
    0.44,
    0.22,
    20,
    (c) => {
      c.beginPath();
      c.moveTo(658, 132);
      c.bezierCurveTo(710, 112, 742, 158, 812, 142);
      c.quadraticCurveTo(790, 172, 806, 206);
      c.bezierCurveTo(742, 220, 710, 178, 658, 202);
      c.closePath();
      c.fill();
    },
    { ink: "fill" }
  );
  ["10", "20", "30"].forEach((t, i) =>
    rw_text(f, t, 122, O[1] - 194 * (i + 1) + 18, 46, { wt: 600 })
  );
  rw_text(f, "0", 138, 1018, 46, { wt: 600 });
  ["2", "4", "6"].forEach((t, i) => rw_text(f, t, O[0] + 182 * (i + 1), 1032, 46, { wt: 600 }));
}

/* ---- Inferences, research findings: tracks in the snow that go over the crest; you know which way they went on ---- */
function rw_findings(f) {
  seed = 41;
  const crest = (x) =>
      470 -
      78 * Math.sin(((x - 60) / 920) * Math.PI) -
      34 * Math.sin(((x - 60) / 920) * Math.PI * 2 + 0.5),
    slope = (c) => {
      c.beginPath();
      c.moveTo(60, crest(60));
      for (let x = 60; x <= 980; x += 8) c.lineTo(x, crest(x));
      c.lineTo(980, 1130);
      c.lineTo(60, 1130);
      c.closePath();
    };
  const S = [642, 372]; // where they went: a low sun
  rw_on(f, 0.08, 0.1, 20, (c) => rw_dot(c, S[0], S[1] - 26, 116), { ink: "fill" });
  hills(f, [
    [
      [
        [60, 330],
        [120, 290],
        [208, 190],
        [250, 236],
        [300, 204],
        [390, 330],
        [450, 372],
        [540, 410],
        [980, 440],
      ],
      0.08,
      [
        [
          [208, 190],
          [196, 260],
          [226, 300],
          [206, 370],
        ],
        [
          [300, 204],
          [290, 270],
          [322, 320],
          [312, 380],
        ],
        [
          [250, 236],
          [254, 300],
        ],
      ],
    ],
    [
      [
        [60, 440],
        [400, 420],
        [700, 410],
        [780, 352],
        [846, 290],
        [884, 318],
        [930, 268],
        [980, 310],
      ],
      0.12,
      [
        [
          [846, 290],
          [836, 340],
          [858, 380],
        ],
        [
          [930, 268],
          [916, 330],
          [940, 390],
        ],
      ],
    ],
  ]);
  rw_on(
    f,
    0.26,
    0.24,
    120,
    (c) => {
      slope(c);
      c.fill();
    },
    { inkW: 4 }
  );
  // the wind's ribs in the snow
  rw_cut(f, 0.06, 5, (c) => {
    slope(c);
    c.clip();
    for (let k = 0; k < 15; k++) {
      const y = 480 + 17 * k + 1.7 * k * k;
      for (let q = 0; q < 2; q++) {
        let x = ran(60, 860);
        const L = ran(80, 240);
        c.lineWidth = 3 + k * 0.18;
        c.beginPath();
        for (let i = 0; i <= 20; i++) {
          const u = i / 20;
          c.lineTo(
            x + L * u,
            y + (crest(x + L * u) - 420) * 0.6 * (1 - k / 18) + Math.sin(u * 5 + k) * 5
          );
        }
        c.stroke();
      }
    }
  });
  // boots: sole and heel, seen slanting away, smaller as they go
  const HZ = crest(626) - 52,
    N = 15,
    wy = (i) => HZ + (1016 - HZ) * 0.828 ** i,
    path = (i) => {
      const y = wy(i),
        e = (1016 - y) / (1016 - HZ);
      return [334 + 300 * e + 84 * Math.sin(e * Math.PI * 1.7) * (1 - 0.7 * e), y];
    };
  const sole = (c) => {
      c.beginPath();
      c.moveTo(-26, 6);
      c.bezierCurveTo(-40, -30, -48, -72, -34, -108);
      c.bezierCurveTo(-20, -138, 22, -140, 36, -108);
      c.bezierCurveTo(48, -72, 36, -30, 27, 6);
      c.quadraticCurveTo(0, 14, -26, 6);
      c.closePath();
    },
    heel = (c) => {
      c.beginPath();
      c.moveTo(-27, 24);
      c.quadraticCurveTo(0, 32, 27, 24);
      c.bezierCurveTo(32, 50, 28, 78, 0, 80);
      c.bezierCurveTo(-28, 78, -32, 50, -27, 24);
      c.closePath();
    };
  for (let i = 0; i < N; i++) {
    const p = path(i),
      q = path(i + 0.3),
      p1 = path(i - 0.3),
      a = Math.atan2(q[0] - p1[0], (p1[1] - q[1]) * 1.5),
      s = (1.0 * (p[1] - HZ)) / (1016 - HZ),
      side = i % 2 ? 1 : -1;
    const go = (d) => (c) => {
      slope(c);
      c.clip();
      c.save();
      c.translate(p[0] + side * 50 * s * Math.cos(a), p[1] + side * 32 * s * Math.sin(a));
      c.scale(1, 0.64);
      c.rotate(a + side * 0.1);
      c.scale(s, s);
      d(c);
      c.restore();
    };
    f.lay(
      (c) => {
        inField(c);
        go((k) => {
          k.lineWidth = 18;
          sole(k);
          k.fill();
          k.stroke();
          heel(k);
          k.fill();
          k.stroke();
        })(c);
      },
      { h: 0.09, w: 9 * s + 1, art: true }
    );
    f.lay(
      (c) => {
        inField(c);
        go((k) => {
          sole(k);
          k.fill();
          heel(k);
          k.fill();
        })(c);
      },
      { h: 0.42, w: 6 * s + 1, mode: "cut", art: true, ink: s < 0.3 ? "fill" : "edge", inkW: 3 }
    );
    if (s > 0.3)
      f.lay(
        (c) => {
          inField(c);
          go((k) => {
            sole(k);
            k.clip();
            for (let j = 0; j < 6; j++) {
              k.lineWidth = 9;
              k.beginPath();
              k.moveTo(-40, -112 + j * 21 + 9);
              k.lineTo(0, -112 + j * 21 - 5);
              k.lineTo(40, -112 + j * 21 + 9);
              k.stroke();
            }
          })(c);
          inField(c);
        },
        { h: 0.14, w: 4 * s + 1, art: true, ink: "fill" }
      );
    if (s > 0.3)
      f.lay(
        (c) => {
          inField(c);
          go((k) => {
            for (let j = 0; j < 2; j++) {
              k.lineWidth = 9;
              k.beginPath();
              k.moveTo(-17, 42 + j * 19);
              k.lineTo(17, 42 + j * 19);
              k.stroke();
            }
          })(c);
        },
        { h: 0.14, w: 4 * s + 1, art: true, ink: "fill" }
      );
  }
  pine(f, 178, 560, 250, 0.4);
  pine(f, 104, 600, 200, 0.44);
  pine(f, 262, 516, 130, 0.38);
  pine(f, 890, 560, 210, 0.42);
  pine(f, 938, 600, 170, 0.46);
  pine(f, 822, 500, 110, 0.38);
}
/** a flat face with a slope of its own, drawn quickly; at: the point whose height is `base` */
function rw_facet(
  f,
  ps,
  base,
  gx,
  gy,
  { at = rw_mid(ps), ink = 2.4, clip = null, full = false } = {}
) {
  const xs = ps.map((p) => p[0]),
    ys = ps.map((p) => p[1]),
    x0 = Math.max(FX0, Math.floor(Math.min(...xs)) - 4),
    y0 = Math.max(FY0, Math.floor(Math.min(...ys)) - 4),
    x1 = Math.min(FX1, Math.ceil(Math.max(...xs)) + 4),
    y1 = Math.min(FY1, Math.ceil(Math.max(...ys)) + 4),
    w = x1 - x0,
    h = y1 - y0;
  if (w < 1 || h < 1) return;
  const draw = (line) => {
    cx.save();
    cx.clearRect(x0, y0, w, h);
    inField(cx);
    if (clip) {
      clip(cx);
      cx.clip();
    }
    cx.fillStyle = cx.strokeStyle = "#fff";
    cx.lineJoin = "round";
    poly(cx, ps);
    if (line) {
      cx.lineWidth = line;
      cx.stroke();
    } else cx.fill();
    cx.restore();
    return cx.getImageData(x0, y0, w, h).data;
  };
  const a = draw(0);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = a[(y * w + x) * 4 + 3] / 255;
      if (!v) continue;
      const i = (y + y0) * W + x + x0;
      f.h[i] = f.h[i] * (1 - v) + v * (base + gx * (x + x0 - at[0]) + gy * (y + y0 - at[1]));
      f.ink[i] = full ? Math.max(f.ink[i] * (1 - v), v) : f.ink[i] * (1 - v);
      f.eng[i] *= 1 - v;
      f.art[i] = Math.max(f.art[i], v);
    }
  if (ink) {
    const b = draw(ink * 1.7);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = b[(y * w + x) * 4 + 3] / 255;
        if (v) {
          const i = (y + y0) * W + x + x0;
          f.ink[i] = Math.max(f.ink[i], v);
        }
      }
  }
}
/** three corners, each with its own height: a true plane between them */
function rw_tri(f, a, b, c, o = {}) {
  const x1 = b[0] - a[0],
    y1 = b[1] - a[1],
    x2 = c[0] - a[0],
    y2 = c[1] - a[1],
    d = x1 * y2 - x2 * y1;
  if (Math.abs(d) < 30) return;
  const lim = (v) => Math.max(-0.012, Math.min(0.012, v));
  rw_facet(
    f,
    [a, b, c],
    (a[2] + b[2] + c[2]) / 3,
    lim(((b[2] - a[2]) * y2 - (c[2] - a[2]) * y1) / d),
    lim(((c[2] - a[2]) * x1 - (b[2] - a[2]) * x2) / d),
    o
  );
}
/** a smooth line through points */
function rw_spline(ps, n = 14) {
  const out = [];
  for (let i = 0; i < ps.length - 1; i++) {
    const a = ps[Math.max(0, i - 1)],
      b = ps[i],
      c = ps[i + 1],
      d = ps[Math.min(ps.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n,
        g = (j) =>
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([g(0), g(1)]);
    }
  }
  out.push(ps[ps.length - 1]);
  return out;
}
/** the same line, moved sideways by o (a number, or a function of how far along it is) */
const rw_side = (L, o) =>
  L.map((p, i) => {
    const a = L[Math.max(0, i - 1)],
      b = L[Math.min(L.length - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      q = typeof o === "function" ? o(i / (L.length - 1), i) : o;
    return [p[0] - ((b[1] - a[1]) / l) * q, p[1] + ((b[0] - a[0]) / l) * q];
  });
/** words set round a circle; a: the angle of their middle, clockwise from the top; under: read from below */
const rw_round = (f, t, X, Y, r, a, s, how = {}) =>
  f.lay(
    (c) => {
      c.font = `620 ${s}px Hanken`;
      const under = Math.cos(a * RAD) < -0.1,
        w = [...t].map((q) => c.measureText(q).width + 1.5),
        all = w.reduce((m, q) => m + q, 0);
      let u = -all / 2;
      c.textAlign = "center";
      [...t].forEach((q, i) => {
        const k = (u + w[i] / 2) / r;
        u += w[i];
        const g = a * RAD + (under ? -k : k);
        c.save();
        c.translate(X + r * Math.sin(g), Y - r * Math.cos(g));
        c.rotate(g + (under ? Math.PI : 0));
        c.fillText(q, 0, s * 0.33);
        c.restore();
      });
    },
    { h: 0.26, w: 4, ink: "fill", art: true, ...how }
  );
/** a wheel with n teeth, its middle opened by spokes */
const rw_wheel = (c, x, y, r, n, p = 0, d = 9, sharp = 0) => {
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const P = PI2 / n,
      q = p + i * P,
      at = (R, a) => c.lineTo(x + R * Math.cos(a), y + R * Math.sin(a));
    if (sharp) {
      at(r - d, q - P * 0.4);
      at(r + d, q + P * 0.12);
      at(r + d, q + P * 0.2);
      at(r - d, q + P * 0.3);
    } else {
      at(r - d, q - P * 0.32);
      at(r, q - P * 0.24);
      at(r + d, q - P * 0.1);
      at(r + d, q + P * 0.1);
      at(r, q + P * 0.24);
      at(r - d, q + P * 0.32);
    }
  }
  c.closePath();
};

/* ---- Words in context, precise word: the one key whose every step fits the lock ---- */
function rw_precise(f) {
  const X = 452,
    bit = [
      [X + 20, 640],
      [X + 112, 640],
      [X + 112, 694],
      [X + 150, 694],
      [X + 150, 640],
      [X + 306, 640],
      [X + 306, 716],
      [X + 250, 716],
      [X + 250, 762],
      [X + 306, 762],
      [X + 306, 826],
      [X + 214, 826],
      [X + 214, 776],
      [X + 172, 776],
      [X + 172, 872],
      [X + 306, 872],
      [X + 306, 924],
      [X + 20, 924],
    ];
  const key = (c, g = 0) => {
    c.lineWidth = g * 2;
    c.lineJoin = "miter";
    c.beginPath();
    c.rect(X - 27, 330, 54, 640);
    c.fill();
    if (g) c.stroke();
    poly(c, bit);
    c.fill();
    if (g) c.stroke();
    c.beginPath();
    c.moveTo(X - 27, 960);
    c.lineTo(X + 27, 960);
    c.lineTo(X + 16, 1000);
    c.lineTo(X - 16, 1000);
    c.closePath();
    c.fill();
    if (g) c.stroke();
  };
  // the lock, cut open to its works
  rw_on(
    f,
    0.2,
    0.26,
    16,
    (c) => {
      rr(c, 120, 536, 800, 524, 22);
      c.fill();
    },
    { inkW: 3.4 }
  );
  rw_cut(
    f,
    0.08,
    6,
    (c) => {
      rr(c, 144, 560, 752, 476, 10);
      c.stroke();
    },
    { ink: "fill" }
  );
  for (const [x, y, a] of [
    [182, 598, 0.5],
    [858, 598, 1.2],
    [182, 998, 2.1],
    [858, 998, 2.7],
  ]) {
    rw_on(f, 0.44, 0.12, 12, (c) => rw_dot(c, x, y, 20));
    rw_cut(f, 0.16, 6, (c) =>
      stroke(c, 7, [
        [x - 14 * Math.cos(a), y - 14 * Math.sin(a)],
        [x + 14 * Math.cos(a), y + 14 * Math.sin(a)],
      ])
    );
  }
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, 536, 920, 600);
      c.clip();
      key(c, 17);
    },
    { h: 0.03, w: 4, mode: "over", base: 0.0, art: true, ink: "edge", inkW: 3.4 }
  ); // the space, the key's own shape and a hair more
  // the wards: rings in the plate that let only this bit go round
  rw_cut(f, 0.08, 5, (c) => {
    c.beginPath();
    c.rect(144, 560, 752, 476);
    c.moveTo(X - 62, 540);
    c.lineTo(X - 62, 1036);
    c.lineTo(X + 340, 1036);
    c.lineTo(X + 340, 604);
    c.lineTo(X + 62, 604);
    c.lineTo(X + 62, 540);
    c.closePath();
    c.clip("evenodd");
    for (const [x, y] of [
      [182, 598],
      [858, 598],
      [182, 998],
      [858, 998],
    ]) {
      c.moveTo(x, y);
    }
    c.beginPath();
    c.rect(0, 0, W, H);
    for (const [x, y] of [
      [182, 598],
      [858, 598],
      [182, 998],
      [858, 998],
    ]) {
      c.moveTo(x + 34, y);
      c.arc(x, y, 34, 0, 7);
    }
    c.clip("evenodd");
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      c.arc(X, 782, 150 + i * 28, 0, 7);
      c.stroke();
    }
  });
  // the key
  rw_on(
    f,
    0.2,
    0.34,
    27,
    (c) => {
      c.fillRect(X - 27, 330, 54, 640);
      c.beginPath();
      c.moveTo(X - 27, 960);
      c.lineTo(X + 27, 960);
      c.lineTo(X + 16, 1000);
      c.lineTo(X - 16, 1000);
      c.fill();
    },
    { ink: "fill" }
  );
  rw_on(
    f,
    0.28,
    0.2,
    9,
    (c) => {
      poly(c, bit);
      c.fill();
    },
    { ink: "fill" }
  );
  rw_cut(f, 0.08, 5, (c) => {
    stroke(c, 5, [
      [X + 44, 664],
      [X + 44, 900],
    ]);
    stroke(c, 5, [
      [X + 60, 664],
      [X + 60, 900],
    ]);
  });
  [
    [462, 108, 26],
    [490, 82, 18],
    [436, 82, 18],
  ].forEach(([y, w, h]) =>
    rw_on(
      f,
      0.44,
      0.22,
      h / 2,
      (c) => {
        rr(c, X - w / 2, y, w, h, h / 2);
        c.fill();
      },
      { ink: "fill" }
    )
  );
  // its bow: three rings round a small one
  const B = [X, 288];
  for (const a of [-90, 30, 150]) {
    const x = B[0] + 100 * Math.cos(a * RAD),
      y = B[1] + 100 * Math.sin(a * RAD);
    rw_on(
      f,
      0.34,
      0.3,
      17,
      (c) => {
        c.beginPath();
        c.arc(x, y, 96, 0, 7);
        c.arc(x, y, 56, 7, 0, true);
        c.fill("evenodd");
      },
      { ink: "fill" }
    );
    rw_cut(f, 0.08, 5, (c) => {
      c.beginPath();
      c.arc(x, y, 76, 0, 7);
      c.stroke();
    });
  }
  rw_on(f, 0.5, 0.26, 20, (c) => rw_dot(c, ...B, 58), { ink: "fill" });
  rw_cut(f, 0.14, 7, (c) => {
    c.beginPath();
    c.arc(...B, 28, 0, 7);
    c.stroke();
  });
  rw_on(
    f,
    0.4,
    0.26,
    18,
    (c) => {
      c.beginPath();
      c.moveTo(X - 44, 350);
      c.quadraticCurveTo(X - 24, 392, X - 27, 440);
      c.lineTo(X + 27, 440);
      c.quadraticCurveTo(X + 24, 392, X + 44, 350);
      c.fill();
    },
    { ink: "fill" }
  );
}

/* ---- Words in context, advanced vocabulary: a plain stone, split, and what was inside it all along ---- */
function rw_vocab(f) {
  seed = 77;
  const blob = (X, Y, R, ph) => {
    const r = (a) =>
      R *
      (1 +
        0.045 * Math.sin(2 * a + ph) +
        0.03 * Math.sin(3 * a + ph * 2.1) +
        0.014 * Math.sin(7 * a + ph));
    return (k, n = 110) =>
      range(n).map((i) => {
        const a = (i / n) * PI2;
        return [X + r(a) * k * Math.cos(a), Y + r(a) * k * Math.sin(a)];
      });
  };
  // the other half, lying face down: only stone
  const bx = 690,
    by = 338,
    back = blob(bx, by, 236, 2.2);
  rw_on(
    f,
    0.02,
    0.5,
    210,
    (c) => {
      poly(c, back(1));
      c.fill();
    },
    { inkW: 3.4 }
  );
  for (let k = 0; k < 5; k++)
    f.lay(
      (c) => {
        inField(c);
        poly(c, back(0.985));
        c.clip();
        for (let i = 0; i < 11; i++) {
          const a = ran(0, PI2),
            r = 236 * Math.sqrt(rnd()),
            q = ran(22, 58);
          c.beginPath();
          for (let j = 0; j < 14; j++) {
            const t = (j / 14) * PI2,
              z = q * (1 + 0.12 * Math.sin(3 * t + i) + 0.07 * Math.sin(5 * t + k));
            c.lineTo(
              bx + r * Math.cos(a) + z * Math.cos(t),
              by + r * Math.sin(a) + z * Math.sin(t) * 0.86
            );
          }
          c.closePath();
          c.fill();
        }
      },
      { h: 0.075, w: 26, art: true }
    );
  rw_cut(f, 0.08, 6, (c) => {
    poly(c, back(0.97));
    c.clip();
    for (let i = 0; i < 90; i++) {
      const a = ran(0, PI2),
        r = 240 * Math.sqrt(rnd());
      rw_dot(c, bx + r * Math.cos(a), by + r * Math.sin(a), ran(2, 5.5));
    }
  });
  // the near half: rind, bands of agate, then crystal
  const X = 456,
    Y = 690,
    R = 352,
    S = blob(X, Y, R, 0.6);
  rw_on(
    f,
    0.2,
    0.42,
    40,
    (c) => {
      poly(c, S(1));
      c.fill();
    },
    { inkW: 3.6 }
  );
  rw_cut(f, 0.09, 8, (c) => {
    poly(c, S(0.99));
    poly(c, S(0.99));
    c.clip();
    for (let i = 0; i < 150; i++) {
      const a = ran(0, PI2),
        r = R * ran(0.93, 1.03);
      rw_dot(c, X + r * Math.cos(a), Y + r * Math.sin(a), ran(2.5, 7));
    }
  });
  rw_on(f, 0.5, 0.03, 5, (c) => {
    poly(c, S(0.9));
    c.fill();
  });
  [0.872, 0.846, 0.826, 0.8, 0.784].forEach((k, i) =>
    rw_ln(
      f,
      0.5,
      i % 2 ? 4 : 7,
      (c) => {
        poly(c, S(k));
        c.stroke();
      },
      { h: 0.12 }
    )
  );
  rw_on(f, 0.03, 0.04, 10, (c) => {
    poly(c, S(0.762));
    c.fill();
  });
  const inside = (c) => poly(c, S(0.762)),
    G = 0.0052,
    lit = (a, k = G) => [Math.cos(a) * -k, Math.sin(a) * -k];
  // deep in the middle they point straight at you: six faces to a point
  const head = (x, y, r, t, base) => {
    const v = range(6).map((i) => [
        x + r * Math.cos(t + i * 60 * RAD) * (1 + 0.16 * Math.sin(i * 2.3 + t)),
        y + r * Math.sin(t + i * 60 * RAD) * (1 + 0.16 * Math.cos(i * 1.7 + t)),
      ]),
      p = [x + r * 0.16 * Math.cos(t * 5), y + r * 0.16 * Math.sin(t * 5)];
    v.forEach((q, i) =>
      rw_facet(f, [p, q, v[(i + 1) % 6]], base + 0.18, ...lit(t + (i + 0.5) * 60 * RAD, 0.0062), {
        at: p,
        clip: inside,
        ink: 1.5,
        full: i % 3 === 0,
      })
    );
  };
  const spots = [];
  for (let i = 0; i < 400 && spots.length < 34; i++) {
    const a = ran(0, PI2),
      r = 150 * Math.sqrt(rnd()),
      p = [X + r * Math.cos(a), Y + r * Math.sin(a), ran(24, 44)];
    if (spots.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > (q[2] + p[2]) * 0.7))
      spots.push(p);
  }
  spots.forEach(([x, y, r]) => head(x, y, r, ran(0, 6), 0.06));
  // round the rim they lean in, longer and nearer: three long faces and a cut point each
  const spear = (a, k0, L, w, base) => {
    const r0 = R * k0,
      u = [Math.cos(a), Math.sin(a)],
      v = [-u[1], u[0]],
      P = (l, s) => [X + u[0] * (r0 - l) + v[0] * s, Y + u[1] * (r0 - l) + v[1] * s],
      m = ran(-0.3, 0.3) * w,
      sh = L * ran(0.6, 0.72),
      tip = P(L, m * 0.6),
      A = P(0, -w),
      B = P(0, w),
      a1 = P(sh * ran(0.92, 1.04), -w * 0.92),
      b1 = P(sh * ran(0.92, 1.04), w * 0.92),
      m0 = P(0, m - w * 0.28),
      m1 = P(sh * 1.04, m - w * 0.3),
      n0 = P(0, m + w * 0.42),
      n1 = P(sh * 0.96, m + w * 0.4);
    const g = (s, l) => [v[0] * s + -u[0] * l, v[1] * s + -u[1] * l],
      put = (ps, s, l, full = false) =>
        rw_facet(f, ps, base, ...g(s, l), { at: m1, clip: inside, ink: 1.5, full });
    put([A, a1, m1, m0], 0.009, 0.0004, true);
    put([m0, m1, n1, n0], 0.0002, 0.0014);
    put([n0, n1, b1, B], -0.009, 0.0004);
    put([a1, m1, tip], 0.007, -0.004);
    put([m1, n1, tip], 0, -0.0062, true);
    put([n1, b1, tip], -0.007, -0.004);
  };
  for (const [n, k0, L0, L1, w0, w1, base, off] of [
    [22, 0.62, 110, 160, 20, 30, 0.22, 0.1],
    [26, 0.79, 100, 176, 22, 34, 0.38, 0],
  ]) {
    const order = range(n).sort((a, b) => ((a * 7) % n) - ((b * 7) % n));
    order.forEach((i) =>
      spear(
        ((i + off + ran(-0.2, 0.2)) / n) * PI2,
        k0,
        ran(L0, L1),
        ran(w0, w1),
        base + ran(-0.03, 0.05)
      )
    );
  }
}

/* ---- Purpose of a text: a compass; its needle has settled on what the writer set out to do ---- */
function rw_purpose(f) {
  const X = 520,
    Y = 628,
    N = 30;
  seed = 15;
  const ring = (r0, r1) => (c) => {
    c.beginPath();
    c.arc(X, Y, r1, 0, 7);
    c.arc(X, Y, r0, 7, 0, true);
    c.fill("evenodd");
  };
  // the map it lies on
  rw_on(f, 0.03, 0.02, 6, (c) => c.fillRect(60, 60, 920, 1060), { ink: null });
  rw_cut(
    f,
    0.07,
    4,
    (c) => {
      for (const [x, y, p, n] of [
        [150, 170, 1, 9],
        [900, 1040, 2.4, 9],
        [905, 150, 4, 6],
        [120, 1060, 5, 6],
      ])
        for (let k = 1; k <= n; k++) {
          c.beginPath();
          for (let i = 0; i <= 80; i++) {
            const a = (i / 80) * PI2,
              r =
                k *
                31 *
                (1 + 0.16 * Math.sin(2 * a + p) + 0.09 * Math.sin(3 * a + p * 2 + k * 0.12));
            c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
          }
          c.stroke();
        }
    },
    { ink: "fill" }
  );
  // the loop, the button, the case
  rw_ln(
    f,
    0.12,
    26,
    (c) => {
      c.beginPath();
      c.ellipse(X, 172, 76, 66, 0, 0, 7);
      c.stroke();
    },
    { h: 0.3, ink: "edge" }
  );
  rw_on(f, 0.2, 0.34, 22, (c) => {
    rr(c, X - 40, 222, 80, 70, 10);
    c.fill();
  });
  rw_cut(f, 0.1, 5, (c) => {
    for (let i = -3; i <= 3; i++)
      stroke(c, 5, [
        [X + i * 11, 228],
        [X + i * 11, 262],
      ]);
  });
  rw_on(f, 0.16, 0.44, 34, (c) => rw_dot(c, X, Y, 374), { inkW: 4 });
  rw_cut(
    f,
    0.09,
    6,
    (c) => {
      c.beginPath();
      c.arc(X, Y, 346, 0, 7);
      c.stroke();
    },
    { ink: "fill" }
  );
  rw_on(f, 0.14, 0.05, 8, (c) => rw_dot(c, X, Y, 322));
  rw_on(f, 0.18, 0.08, 6, ring(262, 316));
  rw_cut(
    f,
    0.12,
    5,
    (c) => {
      for (let d = 0; d < 360; d += 5) {
        const q = (d - 90 + N) * RAD,
          l = d % 60 === 0 ? 44 : d % 15 === 0 ? 32 : 18;
        c.lineCap = "butt";
        stroke(c, d % 60 === 0 ? 9 : 5, [
          [X + 312 * Math.cos(q), Y + 312 * Math.sin(q)],
          [X + (312 - l) * Math.cos(q), Y + (312 - l) * Math.sin(q)],
        ]);
      }
    },
    { ink: "fill" }
  );
  ["argue", "explain", "compare", "describe", "illustrate", "question"].forEach((t, i) =>
    rw_round(f, t, X, Y, 226, 30 + i * 60, 50, i ? {} : { h: 0.36, w: 5 })
  );
  rw_on(
    f,
    0.2,
    0.16,
    7,
    (c) => {
      for (let i = 0; i < 6; i++)
        rw_dot(c, X + 226 * Math.sin(i * 60 * RAD), Y - 226 * Math.cos(i * 60 * RAD), 7);
    },
    { ink: "fill" }
  );
  rw_cut(
    f,
    0.07,
    5,
    (c) => {
      for (const r of [184, 172]) {
        c.beginPath();
        c.arc(X, Y, r, 0, 7);
        c.stroke();
      }
    },
    { ink: "fill" }
  );
  rw_cut(f, 0.05, 3, (c) => {
    for (let i = 0; i < 72; i++)
      stroke(c, 3, [
        [X + 60 * Math.cos(i * 5 * RAD), Y + 60 * Math.sin(i * 5 * RAD)],
        [X + 164 * Math.cos(i * 5 * RAD), Y + 164 * Math.sin(i * 5 * RAD)],
      ]);
  });
  // the needle: a long blade, folded down its middle
  const u = [Math.sin(N * RAD), -Math.cos(N * RAD)],
    v = [-u[1], u[0]],
    P = (l, s) => [X + u[0] * l + v[0] * s, Y + u[1] * l + v[1] * s];
  rw_on(
    f,
    0.2,
    0.12,
    10,
    (c) => {
      poly(c, [P(196, 0), P(0, 34), P(-190, 0), P(0, -34)]);
      c.fill();
    },
    { ink: null }
  );
  for (const s of [-1, 1]) {
    rw_facet(f, [P(194, 0), P(0, 30 * s), P(0, 0)], 0.62, -v[0] * s * 0.009, -v[1] * s * 0.009, {
      at: P(0, 0),
      ink: 3,
    });
    rw_facet(f, [P(-188, 0), P(0, 30 * s), P(0, 0)], 0.62, -v[0] * s * 0.009, -v[1] * s * 0.009, {
      at: P(0, 0),
      ink: 3,
    });
  }
  f.lay(
    (c) => {
      poly(c, [P(194, 0), P(0, 30), P(0, -30)]);
      c.fill();
    },
    { h: 0.02, w: 3, art: true, ink: "fill" }
  );
  rw_cut(f, 0.05, 3, (c) => {
    for (let i = 1; i < 12; i++) {
      const l = -i * 14,
        w = 30 * (1 - (i * 14) / 188) * 0.7;
      stroke(c, 3, [P(l, -w), P(l, w)]);
    }
  });
  rw_on(f, 0.62, 0.26, 26, (c) => rw_dot(c, X, Y, 28));
  rw_cut(f, 0.14, 8, (c) => rw_dot(c, X, Y, 8));
}

/* ---- Function of a sentence: a watch at work, one wheel lifted out to see what it does ---- */
function rw_function(f) {
  const X = 462,
    Y = 692,
    R = 350,
    at = (x, y) => [X + x, Y + y],
    Sx = 96,
    Sy = -112,
    L = [784, 258],
    rw = 118;
  seed = 3;
  const ring = (x, y, r0, r1) => (c) => {
    c.beginPath();
    c.arc(x, y, r1, 0, 7);
    c.arc(x, y, r0, 7, 0, true);
    c.fill("evenodd");
  };
  // the case, its crown turned to the upper left
  const A = -122 * RAD,
    u = [Math.cos(A), Math.sin(A)];
  rw_ln(
    f,
    0.08,
    25,
    (c) => {
      c.beginPath();
      c.ellipse(X + u[0] * 462, Y + u[1] * 462, 78, 66, A + Math.PI / 2, 0, 7);
      c.stroke();
    },
    { h: 0.3, ink: "edge" }
  );
  rw_on(f, 0.16, 0.36, 30, (c) =>
    rw_in(c, X + u[0] * 366, Y + u[1] * 366, A, 1, (q) => {
      rr(q, -30, -40, 74, 80, 10);
      q.fill();
    })
  );
  rw_cut(f, 0.1, 5, (c) =>
    rw_in(c, X + u[0] * 366, Y + u[1] * 366, A, 1, (q) => {
      for (let i = -3; i <= 3; i++)
        stroke(q, 5, [
          [4, i * 11],
          [40, i * 11],
        ]);
    })
  );
  rw_on(f, 0.12, 0.46, 32, (c) => rw_dot(c, X, Y, R), { inkW: 4 });
  rw_cut(
    f,
    0.09,
    6,
    (c) => {
      c.beginPath();
      c.arc(X, Y, R - 22, 0, 7);
      c.stroke();
    },
    { ink: "fill" }
  );
  rw_on(f, 0.08, 0.06, 6, (c) => rw_dot(c, X, Y, R - 42)); // the plate
  // its empty place
  rw_on(f, 0.03, 0.02, 6, (c) => rw_dot(c, ...at(Sx, Sy), rw + 6), { ink: null });
  rw_ln(
    f,
    0.06,
    7,
    (c) => {
      c.setLineDash([15, 16]);
      c.beginPath();
      c.arc(...at(Sx, Sy), rw + 2, 0, 7);
      c.stroke();
    },
    { h: 0.14 }
  );
  // the wheels that stay
  const wheel = (x, y, r, n, base, sp, o = {}) => {
    rw_on(
      f,
      base,
      0.18,
      8,
      (c) => {
        rw_wheel(c, x, y, r, n, o.p || 0, o.d || 8, o.sharp);
        c.moveTo(x + r * 0.76, y);
        c.arc(x, y, r * 0.76, 0, PI2, true);
        c.closePath();
        c.fill("evenodd");
      },
      { ink: o.ink || "edge", inkW: 2.2 }
    );
    rw_on(
      f,
      base,
      0.14,
      8,
      (c) => {
        for (let i = 0; i < sp; i++) {
          const q = (i / sp) * PI2 + 0.3,
            k = [Math.cos(q), Math.sin(q)],
            w = r * 0.075;
          c.beginPath();
          c.moveTo(x - k[1] * w * 1.7, y + k[0] * w * 1.7);
          c.quadraticCurveTo(
            x + k[0] * r * 0.4 - k[1] * w * 0.6,
            y + k[1] * r * 0.4 + k[0] * w * 0.6,
            x + k[0] * r * 0.8 - k[1] * w * 1.4,
            y + k[1] * r * 0.8 + k[0] * w * 1.4
          );
          c.lineTo(x + k[0] * r * 0.8 + k[1] * w * 1.4, y + k[1] * r * 0.8 - k[0] * w * 1.4);
          c.quadraticCurveTo(
            x + k[0] * r * 0.4 + k[1] * w * 0.6,
            y + k[1] * r * 0.4 - k[0] * w * 0.6,
            x + k[1] * w * 1.7,
            y - k[0] * w * 1.7
          );
          c.fill();
        }
      },
      { ink: o.ink || "edge", inkW: 2.2 }
    );
    rw_on(f, base + 0.1, 0.2, r * 0.14, (c) => rw_dot(c, x, y, r * 0.2), { ink: o.ink || "edge" });
  };
  const jewel = (x, y, r, b) => {
      rw_on(f, b, 0.14, 6, ring(x, y, r * 0.55, r));
      rw_on(f, b, 0.12, r * 0.5, (c) => rw_dot(c, x, y, r * 0.5), { ink: "fill" });
    },
    screw = (x, y, a, b) => {
      rw_on(f, b, 0.12, 8, (c) => rw_dot(c, x, y, 14));
      rw_cut(f, 0.12, 5, (c) =>
        stroke(c, 5, [
          [x - 10 * Math.cos(a), y - 10 * Math.sin(a)],
          [x + 10 * Math.cos(a), y + 10 * Math.sin(a)],
        ])
      );
    };
  {
    const [x, y] = at(-150, -62),
      r = 126;
    rw_on(
      f,
      0.16,
      0.16,
      8,
      (c) => {
        rw_wheel(c, x, y, r, 44, 0, 8);
        c.fill();
      },
      { inkW: 2.2 }
    );
    rw_on(f, 0.28, 0.1, 10, (c) => rw_dot(c, x, y, r * 0.8));
    rw_cut(
      f,
      0.09,
      6,
      (c) => {
        c.beginPath();
        for (let i = 0; i <= 260; i++) {
          const t = i / 260,
            q = t * PI2 * 5;
          c.lineTo(
            x + r * (0.24 + 0.48 * t) * Math.cos(q),
            y + r * (0.24 + 0.48 * t) * Math.sin(q)
          );
        }
        c.stroke();
      },
      { ink: "fill" }
    );
    rw_on(f, 0.36, 0.2, 14, (c) => rw_dot(c, x, y, 24));
    rw_cut(f, 0.14, 7, (c) =>
      stroke(c, 7, [
        [x - 15, y - 8],
        [x + 15, y + 8],
      ])
    );
  }
  wheel(...at(-112, 172), 60, 26, 0.16, 5);
  wheel(...at(212, 48), 52, 15, 0.16, 4, { sharp: 1, d: 11 });
  {
    const [x, y] = at(58, 160),
      r = 112;
    rw_on(f, 0.3, 0.2, 9, ring(x, y, r - 20, r));
    rw_on(
      f,
      0.34,
      0.16,
      6,
      (c) => {
        for (let i = 0; i < 16; i++) {
          const q = (i / 16) * PI2;
          rw_in(c, x + (r + 5) * Math.cos(q), y + (r + 5) * Math.sin(q), q, 1, (k) => {
            rr(k, -8, -6, 15, 12, 3);
            k.fill();
          });
        }
      },
      { inkW: 1.6 }
    );
    rw_on(f, 0.3, 0.14, 7, (c) => {
      for (let i = 0; i < 3; i++) {
        const q = (i / 3) * PI2 + 0.5;
        stroke(c, 15, [
          [x, y],
          [x + (r - 12) * Math.cos(q), y + (r - 12) * Math.sin(q)],
        ]);
      }
    });
    rw_ln(
      f,
      0.42,
      4.5,
      (c) => {
        c.beginPath();
        for (let i = 0; i <= 300; i++) {
          const t = i / 300,
            q = t * PI2 * 6;
          c.lineTo(x + (12 + 56 * t) * Math.cos(q), y + (12 + 56 * t) * Math.sin(q));
        }
        c.stroke();
      },
      { h: 0.12 }
    );
    rw_on(f, 0.54, 0.14, 10, (c) => {
      c.beginPath();
      c.moveTo(x - 15, y - 14);
      c.quadraticCurveTo(x + 10, y + 60, x + 44, y + 128);
      c.quadraticCurveTo(x + 70, y + 112, x + 92, y + 90);
      c.quadraticCurveTo(x + 40, y + 40, x + 21, y - 6);
      c.arc(x, y, 22, 0, Math.PI * 1.15, true);
      c.fill();
    });
    jewel(x, y, 13, 0.64);
    screw(x + 62, y + 94, 0.9, 0.64);
  }
  // a bridge, its two jewels, its screws; the jewel the lifted wheel turns in
  rw_on(f, 0.34, 0.12, 9, (c) => {
    c.beginPath();
    c.moveTo(...at(-30, -286));
    c.bezierCurveTo(...at(-46, -230), ...at(-30, -210), ...at(-60, -190));
    c.bezierCurveTo(...at(-110, -196), ...at(-170, -214), ...at(-206, -206));
    c.bezierCurveTo(...at(-150, -262), ...at(-90, -286), ...at(-30, -286));
    c.fill();
  });
  screw(...at(-64, -248), 0.4, 0.44);
  screw(...at(-138, -222), 1.7, 0.44);
  screw(...at(268, 118), 2.2, 0.14);
  screw(...at(-248, 118), 1.1, 0.14);
  screw(...at(-30, 268), 0.2, 0.14);
  jewel(...at(Sx, Sy), 24, 0.1);
  // and the wheel itself, up on its axis
  const p0 = at(Sx, Sy);
  rw_ln(
    f,
    0.62,
    8,
    (c) => {
      c.setLineDash([17, 17]);
      stroke(c, 8, [
        [p0[0] + 20, p0[1] - 26],
        [L[0] - 60, L[1] + 78],
      ]);
    },
    { h: 0.14 }
  );
  rw_on(f, 0.4, 0.05, 20, (c) => rw_dot(c, ...L, 4), { ink: null });
  wheel(...L, rw * 1.16, 34, 0.5, 5, { ink: "fill", d: 10 });
  rw_cut(f, 0.07, 5, (c) => {
    c.beginPath();
    c.arc(...L, rw * 1.16 * 0.84, 0, 7);
    c.stroke();
  });
  rw_on(f, 0.7, 0.2, 7, (c) => {
    rw_wheel(c, ...L, 24, 9, 0, 6);
    c.fill();
  });
  rw_cut(f, 0.2, 8, (c) => rw_dot(c, ...L, 8));
}

/* ---- Cross-text connections, comparing: two rivers that meet and run on side by side, each still its own ---- */
function rw_compare(f) {
  seed = 29;
  const wd = 77,
    A = rw_spline([
      [196, 20],
      [214, 170],
      [322, 322],
      [424, 470],
      [446, 640],
      [398, 800],
      [418, 960],
      [500, 1150],
    ]),
    B = rw_spline([
      [884, 20],
      [828, 180],
      [716, 322],
      [610, 462],
      [600, 640],
      [552, 800],
      [572, 960],
      [654, 1150],
    ]),
    band = (c, L, w) => {
      c.lineCap = "butt";
      stroke(c, w * 2, L);
    };
  const river = (c) => {
    band(c, A, wd);
    band(c, B, wd);
  };
  const near = (x, y) =>
    Math.min(...[A, B].map((L) => Math.min(...L.map((p) => Math.hypot(p[0] - x, p[1] - y)))));
  rw_on(
    f,
    0.4,
    0.02,
    6,
    (c) => {
      c.fillRect(60, 60, 920, 1060);
    },
    { ink: null }
  );
  // the fields on the far side, each ploughed its own way
  const plots = [
    [
      [960, 420],
      [760, 470],
      [712, 640],
      [960, 640],
    ],
    [
      [960, 654],
      [710, 654],
      [668, 800],
      [700, 846],
      [960, 830],
    ],
    [
      [960, 846],
      [700, 862],
      [694, 960],
      [770, 1110],
      [980, 1110],
    ],
  ];
  plots.forEach((p, k) => {
    rw_on(f, 0.44, 0.08, 9, (c) => {
      poly(c, p);
      c.fill();
    });
    rw_cut(
      f,
      0.08,
      6,
      (c) => {
        poly(c, p);
        c.clip();
        const a = [0.35, -0.5, 1.15][k];
        for (let i = -30; i < 30; i++) {
          const o = i * 20;
          stroke(c, 6, [
            [830 + o * Math.sin(a) - 400 * Math.cos(a), 740 - o * Math.cos(a) - 400 * Math.sin(a)],
            [830 + o * Math.sin(a) + 400 * Math.cos(a), 740 - o * Math.cos(a) + 400 * Math.sin(a)],
          ]);
        }
      },
      { w: 3 }
    );
  });
  // the water
  f.lay(
    (c) => {
      inField(c);
      river(c);
    },
    { h: 0.02, w: 8, mode: "over", base: 0.0, art: true, ink: "edge", inkW: 5 }
  );
  // one runs in long smooth lines, the other in short broken waves
  rw_ln(
    f,
    0.03,
    8,
    (c) => {
      for (let i = -2; i <= 2; i++)
        stroke(
          c,
          8,
          rw_side(A, (t) => i * 27 + 3 * Math.sin(t * 16 + i))
        );
    },
    { h: 0.13 }
  );
  rw_ln(
    f,
    0.05,
    7,
    (c) => {
      for (let i = 2; i < B.length - 2; i += 4) {
        const k = i,
          p = B[k],
          q = B[Math.min(B.length - 1, k + 1)],
          a = Math.atan2(q[1] - p[1], q[0] - p[0]);
        rw_in(c, p[0], p[1], a - Math.PI / 2, 1, (z) => {
          z.lineWidth = 8;
          z.beginPath();
          for (let u = -56; u <= 56; u += 4) z.lineTo(u, 10 * Math.sin(u * 0.168));
          z.stroke();
        });
      }
    },
    { h: 0.13 }
  );
  // the seam between them, never quite straight
  const seam = A.map((p, i) => [(p[0] + B[i][0]) / 2, (p[1] + B[i][1]) / 2]).filter(
    (p) => p[1] > 560
  );
  rw_ln(
    f,
    0.12,
    13,
    (c) =>
      stroke(
        c,
        13,
        rw_side(seam, (t) => 9 * Math.sin(t * 34) * Math.min(1, t * 6))
      ),
    { h: 0.24 }
  );
  // a wood, from straight above: crown over crown
  const tree = [];
  for (let i = 0; i < 2600 && tree.length < 190; i++) {
    const x = ran(70, 970),
      y = ran(70, 1100),
      r = ran(27, 46);
    if (near(x, y) < wd + r * 0.8 + 6) continue;
    if (x > 500 && y > 380) continue;
    if (x > 480 && y > 60 && x > 400 && y < 380 && x < 800) {
      if (rnd() < 0.35) continue;
    }
    if (tree.every((q) => Math.hypot(q[0] - x, q[1] - y) > (q[2] + r) * 0.62)) tree.push([x, y, r]);
  }
  for (let k = 0; k < 5; k++) {
    rw_on(
      f,
      0.44 + k * 0.035,
      0.26,
      32,
      (c) =>
        tree.forEach(([x, y, r], i) => {
          if (i % 5 !== k) return;
          c.beginPath();
          for (let j = 0; j <= 36; j++) {
            const a = (j / 36) * PI2,
              q = r * (1 + 0.1 * Math.sin(a * 7 + i));
            c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a));
          }
          c.fill();
        }),
      { inkW: 2 }
    );
    rw_cut(f, 0.07, 3.5, (c) =>
      tree.forEach(([x, y, r], i) => {
        if (i % 5 !== k) return;
        for (let j = 0; j < 5; j++) {
          const a = j * 1.2566 + i;
          c.beginPath();
          c.arc(x + r * 0.5 * Math.cos(a), y + r * 0.5 * Math.sin(a), r * 0.24, a - 1.4, a + 1.4);
          c.stroke();
        }
      })
    );
  }
}

/* ---- Cross-text connections, responding: strike one fork and its twin across the room sounds back ---- */
function rw_respond(f) {
  seed = 53;
  const FX = [262, 778],
    TY = 236,
    U = 600,
    half = 62,
    tw = 21; // where the forks stand, their tips, the bend, half the gap
  rw_on(f, 0.04, 0.08, 16, (c) => {
    rr(c, 60, 1036, 920, 90, 4);
    c.fill();
  });
  rw_cut(f, 0.06, 4, (c) => {
    stroke(c, 4, [
      [60, 1062],
      [980, 1062],
    ]);
    for (let i = 0; i < 9; i++)
      stroke(c, 3, [
        [90 + i * 104, 1062],
        [70 + i * 108, 1096],
      ]);
  });
  // the call goes out in full rings; the answer comes back in finer ones
  for (const s of [0, 1]) {
    const x = FX[s],
      y = 420;
    range(5).forEach((k) => {
      const r = 104 + k * 37,
        a = (46 - k * 2.5) * RAD,
        m = s ? Math.PI : 0;
      for (const o of s ? [-7, 7] : [0])
        rw_ln(
          f,
          0.12,
          s ? 6 : 19 - k * 1.7,
          (c) => {
            c.beginPath();
            c.arc(x, y, r + o, m - a, m + a);
            c.stroke();
          },
          { h: 0.34 - k * 0.03 }
        );
    });
  }
  for (const s of [0, 1]) {
    const x = FX[s],
      q = s ? -1 : 1,
      X = (u) => x + q * u;
    // the box that carries the note, its mouth turned to the other
    rw_on(f, 0.14, 0.12, 8, (c) => {
      poly(c, [
        [X(-158), 846],
        [X(172), 846],
        [X(204), 818],
        [X(-126), 818],
      ]);
      c.fill();
    });
    rw_on(f, 0.2, 0.18, 10, (c) => {
      poly(c, [
        [X(-158), 846],
        [X(172), 846],
        [X(172), 1022],
        [X(-158), 1022],
      ]);
      c.fill();
    });
    rw_on(f, 0.02, 0.04, 6, (c) => {
      poly(c, [
        [X(172), 846],
        [X(204), 818],
        [X(204), 988],
        [X(172), 1022],
      ]);
      c.fill();
    });
    rw_ln(
      f,
      0.3,
      9,
      (c) => {
        poly(c, [
          [X(172), 846],
          [X(204), 818],
          [X(204), 988],
          [X(172), 1022],
        ]);
        c.stroke();
      },
      { h: 0.16 }
    );
    rw_cut(f, 0.07, 4, (c) => {
      poly(c, [
        [X(-146), 856],
        [X(162), 856],
        [X(162), 1012],
        [X(-146), 1012],
      ]);
      c.clip();
      for (let i = 0; i < 13; i++) {
        const y = 862 + i * 13;
        c.lineWidth = 3.5;
        c.beginPath();
        for (let u = -160; u <= 176; u += 8) {
          const d = Math.exp(-((u - 20) ** 2) / 3200),
            v = (y - 934) * (1 + 0.9 * d * Math.exp(-((y - 934) ** 2) / 1500));
          c.lineTo(X(u), 934 + v + 3 * Math.sin(u * 0.03 + s * 2));
        }
        c.stroke();
      }
    });
    for (const u of [-130, 142])
      rw_on(f, 0.04, 0.2, 9, (c) => {
        rr(c, X(u) - 22, 1020, 44, 22, 5);
        c.fill();
      });
    // the fork: stem, shoulder, two tines
    rw_on(f, 0.3, 0.16, 10, (c) => {
      rr(c, x - 38, 806, 76, 30, 9);
      c.fill();
    });
    rw_on(
      f,
      0.26,
      0.4,
      18,
      (c) => {
        c.beginPath();
        c.moveTo(x - 15, 700);
        c.lineTo(x - 20, 812);
        c.lineTo(x + 20, 812);
        c.lineTo(x + 15, 700);
        c.fill();
      },
      { ink: "fill" }
    );
    for (const y of [726, 742])
      rw_on(
        f,
        0.5,
        0.18,
        6,
        (c) => {
          rr(c, x - 24, y, 48, 11, 5);
          c.fill();
        },
        { ink: "fill" }
      );
    rw_on(
      f,
      0.26,
      0.42,
      20,
      (c) => {
        c.lineWidth = tw * 2;
        c.lineCap = "butt";
        c.beginPath();
        c.moveTo(x - half, TY);
        c.lineTo(x - half, U);
        c.bezierCurveTo(x - half, U + 74, x - 30, U + 92, x, U + 92);
        c.bezierCurveTo(x + 30, U + 92, x + half, U + 74, x + half, U);
        c.lineTo(x + half, TY);
        c.stroke();
      },
      { ink: "fill" }
    );
    rw_cut(f, 0.07, 4, (c) => {
      for (const e of [-1, 1])
        stroke(c, 4, [
          [x + e * half, TY + 26],
          [x + e * half, U - 10],
        ]);
    });
    // how far each tine swings
    rw_ln(
      f,
      0.1,
      6,
      (c) => {
        for (const e of [-1, 1])
          for (const d of s ? [36] : [36, 52]) {
            if (!s && e < 0) continue;
            c.beginPath();
            c.moveTo(x + e * (half + d), TY - 10 + (d - 36) * 2);
            c.quadraticCurveTo(
              x + e * (half + d - 2),
              TY + 90,
              x + e * (half + d * 0.72),
              TY + 170 - (d - 36) * 2
            );
            c.stroke();
          }
      },
      { h: 0.16 }
    );
  }
  // the mallet that struck the first
  const h0 = [134, 312],
    a = 0.07;
  rw_on(f, 0.4, 0.24, 8, (c) =>
    rw_in(c, ...h0, a, 1, (k) => {
      rr(k, -9, 20, 18, 372, 8);
      k.fill();
    })
  );
  rw_on(f, 0.5, 0.4, 26, (c) =>
    rw_in(c, ...h0, a, 1, (k) => {
      rr(k, -44, -36, 88, 72, 20);
      k.fill();
    })
  );
  rw_cut(f, 0.1, 5, (c) =>
    rw_in(c, ...h0, a, 1, (k) => {
      for (const u of [-26, 26])
        stroke(k, 5, [
          [u, -36],
          [u, 36],
        ]);
    })
  );
}
/** strands laid round one another, over and under, along a line */
function rw_twist(f, L, n, amp, wd, turns, base, o = {}) {
  const N = L.length - 1,
    side = range(n).map((k) =>
      rw_side(L, (t) => amp(t) * Math.cos(t * turns * PI2 + (k * PI2) / n))
    ),
    up = (i, k) => Math.sin((i / N) * turns * PI2 + (k * PI2) / n);
  for (const front of [0, 1])
    for (let k = 0; k < n; k++)
      f.lay(
        (c) => {
          inField(c);
          c.lineWidth = wd;
          let on = false;
          for (let i = 0; i <= N; i++) {
            const v = up(i, k) > -0.12 ? 1 : 0;
            if (v === front || i === 0) {
              if (!on) {
                c.beginPath();
                on = true;
              }
              c.lineTo(...side[k][i]);
            } else if (on) {
              c.lineTo(...side[k][i]);
              c.stroke();
              on = false;
            }
          }
          if (on) c.stroke();
        },
        {
          h: 0.24,
          w: wd / 2,
          mode: "over",
          base: base + front * 0.12,
          art: true,
          ink: "edge",
          inkW: 2.6,
          ...o,
        }
      );
}
/* ---- Rhetorical synthesis, similarities and differences: an oak leaf and a maple leaf, and the part that is both ---- */
function rw_simdiff(f) {
  const half = [
      [13, 4],
      [22, -58],
      [92, -104],
      [116, -142],
      [64, -178],
      [136, -232],
      [160, -276],
      [80, -306],
      [168, -372],
      [176, -424],
      [92, -442],
      [140, -512],
      [128, -556],
      [72, -556],
      [48, -622],
      [0, -640],
    ],
    oak = rw_spline(
      [
        ...half,
        ...half
          .slice(0, -1)
          .reverse()
          .map(([x, y]) => [-x * 0.96, y + 8]),
        half[0],
      ],
      8
    );
  const mh = [
      [0, 100],
      [9, 82],
      [19, 87],
      [13.5, 57],
      [28, 73],
      [31, 66],
      [47, 69],
      [42.5, 54],
      [50, 49],
      [27, 29],
      [29, 20],
      [3, 24],
    ],
    mp = [
      ...mh,
      ...mh
        .slice(1)
        .reverse()
        .map(([x, y]) => [-x, y]),
    ].map(([x, y]) => [x * 7.3, -(y - 22) * 8.1]);
  const put =
      (x, y, a, s) =>
      ([p, q]) => [
        x + s * (p * Math.cos(a) - q * Math.sin(a)),
        y + s * (p * Math.sin(a) + q * Math.cos(a)),
      ],
    O = put(394, 968, -0.14, 1.22),
    M = put(572, 800, 0.24, 0.93);
  const oakP = oak.map(O),
    mapP = [];
  mp.map(M).forEach((p, i, A) => {
    const q = A[(i + 1) % A.length],
      n = [q[1] - p[1], p[0] - q[0]],
      l = Math.hypot(...n),
      d = Math.min(9, l * 0.05);
    for (let k = 0; k < 8; k++) {
      const t = k / 8,
        b = Math.sin(t * Math.PI) * -d;
      mapP.push([
        p[0] + (q[0] - p[0]) * t + (n[0] / l) * b,
        p[1] + (q[1] - p[1]) * t + (n[1] / l) * b,
      ]);
    }
  });
  const oakV = [
    [
      [
        [0, 60],
        [4, -200],
        [0, -636],
      ],
      1,
    ],
  ];
  [
    [-70, 104, -138, 1],
    [-165, 146, -262, 1],
    [-275, 166, -410, 1],
    [-405, 128, -546, 1],
  ].forEach(([y, x, y1]) => {
    for (const s of [1, -1]) {
      const e = [s * x * 0.94, y1 + (s < 0 ? 8 : 0)];
      oakV.push([[[0, y], [e[0] * 0.5, y + (y1 - y) * 0.36], e], 0.62]);
      for (const [t, d] of [
        [0.45, 1],
        [0.66, -1],
        [0.72, 1],
      ]) {
        const p = rw_q([0, y], [e[0] * 0.5, y + (y1 - y) * 0.36], e, t);
        oakV.push([
          [p, [p[0] + s * 16, p[1] - d * 16], [p[0] + s * 30, p[1] - (d > 0 ? 46 : -14)]],
          0.34,
        ]);
      }
    }
  });
  const k = (x, y) => [x * 7.3, -(y - 22) * 8.1],
    base = k(0, 24),
    mapV = [[[base, k(0, 60), k(0, 98)], 1]];
  for (const s of [1, -1]) {
    mapV.push(
      [[base, k(s * 20, 44), k(s * 45, 67.5)], 0.86],
      [[base, k(s * 14, 26), k(s * 27, 21)], 0.6]
    );
    for (const [a, b, c1] of [
      [
        [0, 52],
        [s * 7, 62],
        [s * 17, 84],
      ],
      [
        [0, 70],
        [s * 3, 76],
        [s * 8, 82],
      ],
      [
        [s * 23, 47],
        [s * 27, 58],
        [s * 28.5, 70],
      ],
      [
        [s * 26, 50],
        [s * 36, 49],
        [s * 48, 49],
      ],
      [
        [s * 14, 38],
        [s * 20, 36],
        [s * 26, 30],
      ],
      [
        [0, 38],
        [s * 5, 46],
        [s * 12, 57],
      ],
    ])
      mapV.push([[k(...a), k(...b), k(...c1)], 0.4]);
  }
  const veins = (c, V, T, w) =>
    V.forEach(([p, z]) => {
      c.lineWidth = w * z;
      const q = p.map(T);
      c.beginPath();
      c.moveTo(...q[0]);
      c.quadraticCurveTo(...q[1], ...q[2]);
      c.stroke();
    });
  // stems
  for (const [T, a, b, d] of [
    [O, [0, 6], [6, 60], [-22, 104]],
    [M, base, [0, 90], [38, 214]],
  ])
    rw_ln(
      f,
      0.2,
      17,
      (c) => {
        c.beginPath();
        c.moveTo(...T(a));
        c.quadraticCurveTo(...T(b), ...T(d));
        c.stroke();
      },
      { h: 0.28, ink: "edge" }
    );
  rw_on(
    f,
    0.14,
    0.2,
    60,
    (c) => {
      poly(c, mapP);
      c.fill();
    },
    { inkW: 4 }
  );
  rw_on(
    f,
    0.18,
    0.2,
    60,
    (c) => {
      poly(c, oakP);
      c.fill();
    },
    { inkW: 4 }
  );
  // the two apart: each with its own veins, sunk
  rw_cut(
    f,
    0.13,
    10,
    (c) => {
      poly(c, mapP);
      c.clip();
      veins(c, mapV, M, 11);
    },
    { ink: "fill", w: 4 }
  );
  f.lay(
    (c) => {
      inField(c);
      poly(c, oakP);
      c.clip();
      poly(c, mapP);
      c.clip();
      c.fillRect(0, 0, W, H);
    },
    { h: 0.26, w: 12, mode: "over", base: 0.56, art: true, ink: "fill" }
  );
  rw_cut(
    f,
    0.13,
    10,
    (c) => {
      poly(c, oakP);
      c.clip();
      c.beginPath();
      c.rect(0, 0, W, H);
      mapP.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.clip("evenodd");
      veins(c, oakV, O, 11);
    },
    { ink: "fill", w: 4 }
  );
  // where they lie together: both sets, on ground hatched both ways
  rw_cut(f, 0.11, 5, (c) => {
    poly(c, oakP);
    c.clip();
    poly(c, mapP);
    c.clip();
    for (let i = -60; i < 90; i++) {
      stroke(c, 5, [
        [i * 17, 0],
        [i * 17 + 700, 1100],
      ]);
    }
  });
  rw_cut(
    f,
    0.2,
    10,
    (c) => {
      poly(c, oakP);
      c.clip();
      poly(c, mapP);
      c.clip();
      veins(c, oakV, O, 12);
      veins(c, mapV, M, 12);
    },
    { w: 4 }
  );
}

/* ---- Rhetorical synthesis, presenting a study: the microscope, and what it found ---- */
function rw_study(f) {
  const V = [676, 356],
    R = 254,
    A = -0.27,
    P = [338, 884],
    T = (d) => (c) => rw_in(c, P[0], P[1], A, 1, d),
    at = (x, y) => [
      P[0] + x * Math.cos(A) - y * Math.sin(A),
      P[1] + x * Math.sin(A) + y * Math.cos(A),
    ],
    B = (x, y, w, h, r = 5) =>
      T((c) => {
        rr(c, x, y, w, h, r);
        c.fill();
      });
  const spec = at(74, -98); // from the slide up to the field of view
  rw_ln(
    f,
    0.1,
    7,
    (c) => {
      c.setLineDash([16, 15]);
      stroke(c, 7, [spec, [V[0] - R * 0.93, V[1] + R * 0.38]]);
      stroke(c, 7, [spec, [V[0] + R * 0.56, V[1] + R * 0.84]]);
    },
    { h: 0.16 }
  );
  // the field of view: diatoms, each with its own exact pattern
  rw_on(f, 0.04, 0.04, 10, (c) => rw_dot(c, ...V, R));
  const inV = (c) => {
    c.beginPath();
    c.arc(...V, R - 10, 0, 7);
    c.clip();
  };
  {
    const [x, y, r] = [V[0] - 98, V[1] - 66, 104];
    rw_on(
      f,
      0.16,
      0.24,
      60,
      (c) => {
        inV(c);
        rw_dot(c, x, y, r);
      },
      { inkW: 4 }
    );
    rw_cut(
      f,
      0.12,
      6,
      (c) => {
        inV(c);
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * PI2;
          stroke(c, 5, [
            [x + (i % 2 ? 68 : 44) * Math.cos(a), y + (i % 2 ? 68 : 44) * Math.sin(a)],
            [x + 88 * Math.cos(a), y + 88 * Math.sin(a)],
          ]);
        }
        c.lineWidth = 6;
        c.beginPath();
        c.arc(x, y, 94, 0, 7);
        c.stroke();
      },
      { ink: "fill" }
    );
    rw_on(
      f,
      0.44,
      0.1,
      5,
      (c) => {
        for (let i = 0; i < 19; i++) {
          const q = 8.6 * Math.sqrt(i),
            a = i * 2.39996;
          rw_dot(c, x + q * Math.cos(a), y + q * Math.sin(a), 5.4);
        }
      },
      { ink: "fill" }
    );
  }
  {
    const L = 138,
      w = 40,
      sh = (c) => {
        c.beginPath();
        c.moveTo(-L, 0);
        c.bezierCurveTo(-L * 0.6, -w * 1.3, L * 0.6, -w * 1.3, L, 0);
        c.bezierCurveTo(L * 0.6, w * 1.3, -L * 0.6, w * 1.3, -L, 0);
        c.closePath();
      },
      g = (d) => (c) => {
        inV(c);
        rw_in(c, V[0] + 80, V[1] + 100, -0.36, 1, d);
      };
    rw_on(
      f,
      0.18,
      0.24,
      34,
      g((c) => {
        sh(c);
        c.fill();
      }),
      { inkW: 4 }
    );
    rw_cut(
      f,
      0.12,
      5,
      g((c) => {
        sh(c);
        c.clip();
        for (let i = -13; i <= 13; i++)
          for (const s of [-1, 1])
            if (i)
              stroke(c, 5, [
                [i * 10.5, s * 10],
                [i * 10.5 + i * 0.5, s * 46],
              ]);
      }),
      { ink: "fill" }
    );
    rw_ln(
      f,
      0.42,
      6,
      g((c) => {
        stroke(c, 6, [
          [-L + 22, 0],
          [-14, 0],
        ]);
        stroke(c, 6, [
          [14, 0],
          [L - 22, 0],
        ]);
        rw_dot(c, 0, 0, 8);
      }),
      { h: 0.1 }
    );
  }
  {
    const x = V[0] + 116,
      y = V[1] - 86,
      tri = (k) =>
        range(3).map((i) => {
          const a = (-90 + i * 120 + 6) * RAD;
          return [x + 84 * k * Math.cos(a), y + 84 * k * Math.sin(a)];
        }),
      sh = (c, k) => {
        const p = tri(k);
        c.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = p[i],
            b = p[(i + 1) % 3],
            m = [
              (a[0] + b[0]) / 2 + ((a[0] + b[0]) / 2 - x) * 0.34,
              (a[1] + b[1]) / 2 + ((a[1] + b[1]) / 2 - y) * 0.34,
            ];
          i ? 0 : c.moveTo(...a);
          c.quadraticCurveTo(...m, ...b);
        }
        c.closePath();
      };
    rw_on(
      f,
      0.18,
      0.22,
      40,
      (c) => {
        inV(c);
        sh(c, 1);
        c.fill();
      },
      { inkW: 4 }
    );
    rw_cut(
      f,
      0.1,
      5,
      (c) => {
        inV(c);
        sh(c, 0.8);
        c.stroke();
      },
      { ink: "fill" }
    );
    rw_cut(
      f,
      0.12,
      8,
      (c) => {
        inV(c);
        sh(c, 0.74);
        c.clip();
        for (let j = -6; j <= 6; j++)
          for (let i = -6; i <= 6; i++) rw_dot(c, x + (i + (j % 2) / 2) * 17, y + j * 15, 4.6);
      },
      { ink: "fill" }
    );
  }
  {
    const g = (d) => (c) => {
      inV(c);
      rw_in(c, V[0] - 122, V[1] + 122, 0.5, 1, d);
    };
    rw_on(
      f,
      0.16,
      0.18,
      14,
      g((c) => {
        for (let i = -2; i <= 2; i++) {
          rr(c, i * 27 - 12, -26, 24, 52, 9);
          c.fill();
        }
      }),
      { inkW: 3 }
    );
    rw_cut(
      f,
      0.1,
      5,
      g((c) => {
        for (let i = -2; i <= 2; i++)
          stroke(c, 5, [
            [i * 27, -14],
            [i * 27, 14],
          ]);
      }),
      { ink: "fill" }
    );
  }
  rw_ln(
    f,
    0.3,
    26,
    (c) => {
      c.beginPath();
      c.arc(...V, R, 0, 7);
      c.stroke();
    },
    { h: 0.34 }
  );
  rw_cut(f, 0.09, 5, (c) => {
    c.beginPath();
    c.arc(...V, R, 0, 7);
    c.stroke();
  });
  // foot and pillar
  rw_on(f, 0.24, 0.24, 16, (c) => {
    c.beginPath();
    c.moveTo(126, 1058);
    c.quadraticCurveTo(130, 1012, 190, 1008);
    c.lineTo(520, 1008);
    c.quadraticCurveTo(596, 1014, 600, 1058);
    c.closePath();
    c.fill();
  });
  rw_on(f, 0.3, 0.26, 24, (c) => {
    c.beginPath();
    c.moveTo(262, 1010);
    c.bezierCurveTo(300, 976, 300, 930, 300, 880);
    c.lineTo(376, 880);
    c.bezierCurveTo(376, 930, 380, 976, 424, 1010);
    c.fill();
  });
  // the mirror, the condenser, the stage and its slide
  rw_on(
    f,
    0.3,
    0.2,
    14,
    T((c) => {
      c.beginPath();
      c.ellipse(74, 58, 52, 26, -0.5, 0, 7);
      c.fill();
    }),
    { ink: "fill" }
  );
  rw_ln(
    f,
    0.26,
    10,
    T((c) => {
      c.beginPath();
      c.arc(74, 58, 58, 0.1, Math.PI - 0.1);
      c.stroke();
    }),
    { h: 0.16, ink: "edge" }
  );
  rw_on(f, 0.3, 0.24, 16, B(44, -62, 60, 50));
  rw_on(f, 0.4, 0.26, 10, B(-64, -86, 262, 26, 6));
  rw_on(f, 0.6, 0.14, 4, B(14, -98, 124, 12, 3), { ink: "fill" });
  // the limb: one great curve from pivot to tube
  rw_on(
    f,
    0.36,
    0.3,
    24,
    T((c) => {
      c.beginPath();
      c.moveTo(-36, 34);
      c.bezierCurveTo(-60, -40, -146, -120, -128, -262);
      c.bezierCurveTo(-116, -350, -40, -392, 40, -392);
      c.lineTo(40, -330);
      c.bezierCurveTo(-20, -330, -66, -306, -74, -250);
      c.bezierCurveTo(-86, -140, 0, -80, 36, 20);
      c.closePath();
      c.fill();
    })
  );
  rw_on(
    f,
    0.56,
    0.2,
    16,
    T((c) => rw_dot(c, 0, 0, 30))
  );
  rw_cut(
    f,
    0.12,
    7,
    T((c) =>
      stroke(c, 7, [
        [-16, -8],
        [16, 8],
      ])
    )
  );
  // tube, eyepiece, nosepiece and its lenses
  rw_on(f, 0.36, 0.36, 28, B(46, -604, 56, 140, 4));
  rw_on(
    f,
    0.46,
    0.34,
    18,
    T((c) => {
      c.beginPath();
      c.moveTo(34, -606);
      c.lineTo(28, -650);
      c.lineTo(120, -650);
      c.lineTo(114, -606);
      c.closePath();
      c.fill();
    }),
    { ink: "fill" }
  );
  rw_on(f, 0.36, 0.46, 42, B(32, -470, 84, 236, 6));
  for (const y of [-476, -300, -250]) rw_on(f, 0.62, 0.22, 9, B(26, y, 96, 20, 6), { ink: "fill" });
  for (const a of [0.72, -0.72])
    rw_on(
      f,
      0.3,
      0.26,
      15,
      T((c) =>
        rw_in(c, 74, -222, a, 1, (q) => {
          rr(q, -16, 20, 32, 62, 4);
          q.fill();
          rr(q, -10, 80, 20, 16, 3);
          q.fill();
        })
      )
    );
  rw_on(
    f,
    0.44,
    0.3,
    24,
    T((c) => {
      c.beginPath();
      c.moveTo(34, -234);
      c.lineTo(114, -234);
      c.quadraticCurveTo(112, -196, 74, -190);
      c.quadraticCurveTo(36, -196, 34, -234);
      c.fill();
    })
  );
  rw_on(f, 0.46, 0.32, 18, B(54, -200, 40, 66, 4));
  rw_on(f, 0.46, 0.32, 12, B(61, -136, 26, 26, 3), { ink: "fill" });
  for (const [x, y, r] of [
    [-104, -214, 42],
    [-78, -108, 26],
  ]) {
    rw_on(
      f,
      0.58,
      0.2,
      10,
      T((c) => {
        rw_wheel(c, x, y, r, Math.round(r * 0.8), 0, 3);
        c.fill();
      }),
      { ink: "fill" }
    );
    rw_cut(
      f,
      0.1,
      6,
      T((c) => {
        c.beginPath();
        c.arc(x, y, r * 0.6, 0, 7);
        c.stroke();
      })
    );
  }
}

/* ---- Rhetorical synthesis, meeting a goal: a list of notes; the ones that serve are twisted into one line that hits the mark ---- */
function rw_goal(f) {
  const C = [656, 398],
    R = 286,
    rows = [664, 756, 848, 940, 1032],
    use = [1, 3, 4];
  seed = 21;
  rw_on(f, 0.04, 0.08, 20, (c) => {
    c.beginPath();
    c.moveTo(60, 1066);
    c.quadraticCurveTo(560, 1036, 980, 1062);
    c.lineTo(980, 1130);
    c.lineTo(60, 1130);
    c.fill();
  });
  // the stand
  for (const [a, b] of [
    [
      [720, 300],
      [744, 1040],
    ],
    [
      [520, 560],
      [472, 1068],
    ],
    [
      [800, 560],
      [902, 1074],
    ],
  ]) {
    rw_on(f, 0.1, 0.24, 17, (c) => {
      c.lineCap = "butt";
      stroke(c, 36, [a, b]);
    });
    rw_cut(f, 0.05, 3, (c) => {
      for (const o of [-8, 3, 10])
        stroke(c, 3, [
          [a[0] + o, a[1]],
          [b[0] + o, b[1] - 10],
        ]);
    });
  }
  rw_on(f, 0.2, 0.2, 13, (c) => {
    c.lineCap = "butt";
    stroke(c, 28, [
      [486, 880],
      [876, 880],
    ]);
  });
  // the target: coiled straw, five rings
  rw_on(f, 0.18, 0.2, 18, (c) => rw_dot(c, ...C, R), { inkW: 4 });
  [0.92, 0.73, 0.54, 0.35, 0.17].forEach((k, i) => {
    rw_on(f, 0.3 + i * 0.035, 0.08, 9, (c) => rw_dot(c, C[0], C[1], R * k), {
      ink: "edge",
      inkW: 5,
    });
    if (i % 2 === 0)
      rw_cut(
        f,
        0.07,
        4,
        (c) => {
          const q = [0.73, 0, 0.35, 0, 0][i] * R;
          for (let r = q + 8; r < R * k - 5; r += 9) {
            c.beginPath();
            c.arc(...C, r, 0, 7);
            c.stroke();
          }
        },
        { ink: i === 4 ? null : "fill" }
      );
  });
  // the notes: some are left where they are
  const S = [396, 742],
    u = [C[0] - S[0], C[1] - S[1]],
    l = Math.hypot(...u);
  u[0] /= l;
  u[1] /= l;
  const v = [-u[1], u[0]],
    ph = [2, 0, 1];
  rows.forEach((y, i) => {
    const k = use.indexOf(i);
    rw_on(f, 0.3, 0.34, 23, (c) => rw_dot(c, 138, y, 23), { ink: "fill" });
    if (k < 0)
      return rw_on(f, 0.16, 0.18, 9, (c) => {
        rr(c, 186, y - 9, [148, 0, 96][i], 18, 9);
        c.fill();
      });
    const e = 21 * Math.cos((ph[k] * PI2) / 3),
      E = [S[0] + v[0] * e, S[1] + v[1] * e];
    rw_on(
      f,
      0.3 + 0.03 * k,
      0.24,
      11,
      (c) => {
        c.lineWidth = 22;
        c.beginPath();
        c.moveTo(196, y);
        const d = [60, 120, 190][k];
        c.bezierCurveTo(196 + d, y, E[0] - u[0] * d * 1.1, E[1] - u[1] * d * 1.1, ...E);
        c.stroke();
      },
      { ink: "fill" }
    );
  });
  const end = [C[0] - u[0] * 40, C[1] - u[1] * 40];
  rw_twist(
    f,
    range(121).map((i) => [S[0] + (end[0] - S[0]) * (i / 120), S[1] + (end[1] - S[1]) * (i / 120)]),
    3,
    () => 21,
    26,
    3,
    0.5,
    {}
  );
  rw_on(
    f,
    0.62,
    0.24,
    11,
    (c) =>
      rw_in(c, end[0], end[1], Math.atan2(u[1], u[0]), 1, (q) => {
        rr(q, -20, -29, 26, 58, 8);
        q.fill();
      }),
    { ink: "fill" }
  );
  for (const s of [-1, 1]) {
    const Pp = (a, b) => [end[0] + u[0] * a + v[0] * b, end[1] + u[1] * a + v[1] * b];
    rw_facet(
      f,
      [Pp(66, 0), Pp(-10, 44 * s), Pp(6, 0)],
      0.86,
      -v[0] * s * 0.008,
      -v[1] * s * 0.008,
      { at: Pp(6, 0), ink: 3 }
    );
    f.lay(
      (c) => {
        poly(c, [Pp(66, 0), Pp(-10, 44 * s), Pp(6, 0)]);
        c.fill();
      },
      { h: 0.01, w: 2, art: true, ink: "fill" }
    );
  }
  rw_grass(f, 74, 966, 1072, 1098, 130, 0.12);
}

/* ---- Transitions, contrast: one tree; on this side summer, however on that side winter ---- */
function rw_contrast(f) {
  seed = 63;
  const X = 520,
    segs = [],
    tips = [];
  const grow = (x, y, a, l, w, k) => {
    const b = ran(-0.14, 0.14);
    let x1 = x + l * Math.sin(a + b),
      y1 = y - l * Math.cos(a + b);
    if (x1 < X + 20) {
      x1 = X + 20 + (X + 20 - x1) * 0.6;
      a = Math.abs(a);
    }
    const m = [(x + x1) / 2 + ran(-0.06, 0.06) * l, (y + y1) / 2 + ran(-0.05, 0.05) * l - l * 0.03],
      w1 = w * 0.72;
    if (x1 > 936 || y1 < 122 || y1 > 850) return;
    segs.push([[x, y], m, [x1, y1], w, w1, k]);
    if (k >= 5) return tips.push([x1, y1, a]);
    const n = k < 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const s = n === 3 ? i - 1 : i ? 1 : -1;
      grow(
        x1,
        y1,
        (a + s * ran(0.32, 0.54) + ran(-0.08, 0.08)) * 0.96,
        l * ran(0.7, 0.82),
        w1 * (s ? 0.82 : 0.95),
        k + 1
      );
    }
  };
  [
    [790, 1.2, 172, 34],
    [724, 0.86, 186, 42],
    [664, 0.5, 190, 46],
    [590, 0.2, 180, 40],
  ].forEach(([y, a, l, w]) => grow(X + 14, y, a, l, w, 1));
  const m =
      (s) =>
      ([x, y]) => [X + s * (x - X), y],
    limb = (c, [p, q, r, w0, w1], s) => {
      const N = 8,
        L = range(N + 1).map((i) => m(s)(rw_q(p, q, r, i / N))),
        a = rw_side(L, (t) => (w0 + (w1 - w0) * t) / 2),
        b = rw_side(L, (t) => -(w0 + (w1 - w0) * t) / 2);
      poly(c, [...a, ...b.reverse()]);
      c.fill();
      rw_dot(c, ...L[N], w1 / 2);
      rw_dot(c, ...L[0], w0 / 2);
    };
  // the season behind each half: a sun on this side; on that side a grey sky, and snow coming down
  rw_on(f, 0.02, 0.08, 16, (c) => rw_dot(c, 176, 190, 70), { ink: "fill" });
  rw_on(f, 0.0, 0, 4, (c) => c.fillRect(X, 60, 460, 1060), { ink: null });
  rw_on(f, 0.05, 0.14, 40, (c) => {
    c.beginPath();
    c.moveTo(60, 900);
    c.bezierCurveTo(200, 850, 380, 890, X + 60, 930);
    c.lineTo(X + 60, 1130);
    c.lineTo(60, 1130);
    c.fill();
  });
  rw_on(
    f,
    0.04,
    0.12,
    40,
    (c) => {
      c.beginPath();
      c.moveTo(X, 900);
      c.bezierCurveTo(640, 830, 760, 850, 980, 780);
      c.lineTo(980, 1130);
      c.lineTo(X, 1130);
      c.fill();
    },
    { inkW: 3 }
  );
  rw_on(
    f,
    0.12,
    0.22,
    60,
    (c) => {
      c.beginPath();
      c.moveTo(X, 950);
      c.bezierCurveTo(620, 900, 740, 960, 840, 912);
      c.bezierCurveTo(900, 886, 940, 892, 980, 880);
      c.lineTo(980, 1130);
      c.lineTo(X - 96, 1130);
      c.quadraticCurveTo(X - 40, 1040, X, 950);
      c.fill();
    },
    { inkW: 4 }
  );
  rw_cut(f, 0.05, 5, (c) => {
    for (const [x, y, l] of [
      [640, 1010, 120],
      [780, 984, 130],
      [700, 1050, 160],
      [860, 1030, 80],
    ]) {
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + l * 0.3, y - 14, x + l * 0.6, y + 8, x + l, y - 8);
      c.stroke();
    }
  });
  rw_ln(
    f,
    0.04,
    16,
    (c) => {
      for (let i = 0; i < 60; i++) rw_dot(c, ran(X + 30, 944), ran(96, 800), ran(4.5, 9));
    },
    { h: 0.18, w: 7 }
  );
  // limbs: the same limbs on both sides, then the trunk they share
  for (let k = 5; k >= 1; k--) {
    const set = segs.filter((q) => q[5] === k);
    rw_on(
      f,
      0.2 + (5 - k) * 0.03,
      0.2 + (5 - k) * 0.03,
      Math.max(3, 18 - k * 2.6),
      (c) => {
        set.forEach((q) => limb(c, q, 1));
        set.forEach((q) => limb(c, q, -1));
      },
      { ink: k > 1 ? "fill" : "edge" }
    );
  }
  rw_on(f, 0.3, 0.42, 46, (c) => {
    c.beginPath();
    c.moveTo(X - 33, 566);
    c.bezierCurveTo(X - 36, 680, X - 46, 790, X - 56, 900);
    c.bezierCurveTo(X - 66, 956, X - 104, 982, X - 150, 1004);
    c.quadraticCurveTo(X - 60, 1000, X, 1022);
    c.quadraticCurveTo(X + 60, 1000, X + 150, 1004);
    c.bezierCurveTo(X + 104, 982, X + 66, 956, X + 56, 900);
    c.bezierCurveTo(X + 46, 790, X + 36, 680, X + 33, 566);
    c.quadraticCurveTo(X + 14, 560, X, 606);
    c.quadraticCurveTo(X - 14, 560, X - 33, 566);
    c.fill();
  });
  rw_cut(f, 0.1, 5, (c) => {
    for (let i = -4; i <= 4; i++) {
      c.beginPath();
      for (let y = 600 + Math.abs(i) * 26; y <= 990; y += 36)
        c.lineTo(
          X + i * (5 + (y - 560) * 0.014) * (1 + (y > 900 ? (y - 900) / 70 : 0)) + ran(-3.5, 3.5),
          y
        );
      c.stroke();
    }
  });
  // winter: snow lying thick along the top of every bough
  rw_on(
    f,
    0.5,
    0.26,
    9,
    (c) =>
      segs.forEach(([p, q, r, w0, w1, k]) => {
        const lean = Math.abs(r[0] - p[0]) / (Math.hypot(r[0] - p[0], r[1] - p[1]) + 1);
        if (lean < 0.4 || k > 4) return;
        const t = (7 + w0 * 0.42) * lean,
          L = range(11).map((i) => rw_q(p, q, r, 0.05 + i * 0.09)),
          T = L.map(([x, y], i) => [
            x,
            y -
              (w0 + (w1 - w0) * (i / 10)) * 0.4 -
              t * (0.75 + 0.25 * Math.sin(i * 1.9)) * Math.sin(((i + 0.8) / 11.6) * Math.PI) ** 0.6,
          ]),
          U = L.map(([x, y], i) => [x, y - (w0 + (w1 - w0) * (i / 10)) * 0.1]);
        poly(c, [...T, ...U.reverse()]);
        c.fill();
      }),
    { ink: "fill" }
  );
  // summer: leaf over leaf, on the same twigs
  const leaves = [];
  tips.forEach(([x, y]) => {
    const [x1, y1] = m(-1)([x, y]);
    for (let i = 0; i < 5; i++)
      leaves.push([x1 + ran(-40, 40), y1 + ran(-40, 40), ran(0, PI2), ran(44, 64)]);
  });
  segs.forEach((s) => {
    if (s[5] > 1)
      for (let i = 0; i < 3; i++) {
        const p = m(-1)(rw_q(s[0], s[1], s[2], 0.3 + 0.7 * rnd()));
        leaves.push([p[0] + ran(-26, 26), p[1] + ran(-26, 26), ran(0, PI2), ran(44, 62)]);
      }
  });
  const lf = leaves.filter(([x, y]) => x < X - 34 && x > 104 && y > 112 && y < 850),
    K = 10;
  for (let k = 0; k < K; k++) {
    const some = lf.filter((_, i) => (i * 7) % K === k);
    rw_on(
      f,
      0.32 + k * 0.026,
      0.2,
      11,
      (c) =>
        some.forEach(([x, y, a, l]) =>
          rw_in(c, x, y, a, 1, (q) => {
            q.beginPath();
            q.moveTo(-l / 2, 0);
            q.bezierCurveTo(-l * 0.3, -l * 0.34, l * 0.2, -l * 0.3, l / 2, 0);
            q.bezierCurveTo(l * 0.2, l * 0.3, -l * 0.3, l * 0.34, -l / 2, 0);
            q.fill();
          })
        ),
      { inkW: 2.2 }
    );
    rw_cut(f, 0.08, 3.5, (c) =>
      some.forEach(([x, y, a, l]) =>
        rw_in(c, x, y, a, 1, (q) =>
          stroke(q, 3.5, [
            [-l / 2, 0],
            [l * 0.34, 0],
          ])
        )
      )
    );
  }
  rw_grass(f, 74, X - 120, 960, 1096, 84, 0.18, 34);
}

/* ---- Transitions, cause and sequence: one falls, therefore the next ---- */
function rw_cause(f) {
  const tall = 1.36,
    wide = 0.74,
    thick = 0.2,
    gap = 0.66,
    pitch = 0.68,
    cam = [0, 5.2, -4.6],
    F = 1050;
  const view = ([x, y, z]) => {
      const X = x - cam[0],
        Y = y - cam[1],
        Z = z - cam[2];
      return [
        X,
        Y * Math.cos(pitch) + Z * Math.sin(pitch),
        -Y * Math.sin(pitch) + Z * Math.cos(pitch),
      ];
    },
    pr = (p) => {
      const [x, y, z] = view(p);
      return [520 + (F * x) / z, 655 - (F * y) / z];
    };
  const path = rw_spline(
      [
        [-1.75, -1.2],
        [-0.9, -0.6],
        [0.3, 0],
        [1.45, 0.8],
        [1.75, 2.1],
        [0.7, 3.2],
        [-1.1, 3.9],
        [-2.3, 5.1],
        [-1.9, 6.7],
        [-0.1, 7.7],
        [2.2, 8.6],
        [4, 10.2],
        [4.2, 12.6],
      ],
      60
    ),
    tiles = [];
  let s = 0,
    next = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i],
      b = path[i + 1],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s >= next) {
      tiles.push([a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0])]);
      next += gap;
    }
    s += l;
  }
  // how far each has fallen: its top edge rests on the back of the one it is pushing
  const lean = (ph) => {
    let lo = ph,
      hi = 1.4;
    const hit = (th) => {
      const cx1 = thick + tall * Math.sin(th),
        cy1 = tall * Math.cos(th),
        px = gap + thick - thick * Math.cos(ph),
        py = thick * Math.sin(ph);
      return (cx1 - px) * Math.cos(ph) - (cy1 - py) * Math.sin(ph) > 0;
    };
    for (let i = 0; i < 40; i++) {
      const q = (lo + hi) / 2;
      hit(q) ? (hi = q) : (lo = q);
    }
    return lo;
  };
  const falling = 5,
    th = tiles.map(() => 0);
  th[falling - 1] = 0.13;
  for (let i = falling - 2; i >= 0; i--) th[i] = lean(th[i + 1]);
  // the table
  rw_on(f, 0.0, 0.02, 6, (c) => c.fillRect(60, 60, 920, 1060), { ink: null });
  rw_cut(f, 0.06, 4, (c) => {
    for (let i = -14; i <= 14; i++) stroke(c, 4, [pr([i * 0.9, 0, -3.2]), pr([i * 0.9, 0, 40])]);
    for (let k = 0; k < 24; k++) {
      const z = -3 + k * 0.9;
      stroke(c, 4, [pr([-14, 0, z]), pr([14, 0, z])]);
    }
  });
  const pips = {
    0: [],
    1: [[0, 0]],
    2: [
      [-1, 1],
      [1, -1],
    ],
    3: [
      [-1, 1],
      [0, 0],
      [1, -1],
    ],
    4: [
      [-1, 1],
      [1, -1],
      [-1, -1],
      [1, 1],
    ],
    5: [
      [-1, 1],
      [1, -1],
      [-1, -1],
      [1, 1],
      [0, 0],
    ],
    6: [
      [-1, 1],
      [1, -1],
      [-1, -1],
      [1, 1],
      [-1, 0],
      [1, 0],
    ],
  };
  const all = tiles
    .map(([x, z, a], i) => {
      const d = [Math.cos(a), Math.sin(a)],
        n = [-d[1], d[0]],
        ct = Math.cos(th[i]),
        st = Math.sin(th[i]);
      const P = (u, v, w) => {
        const q = u - thick / 2,
          r = thick / 2 + q * ct + v * st - 0,
          y = -q * ct * 0 + v * ct - q * st;
        const g = r - thick / 2 - (thick / 2) * 0;
        return [x + d[0] * g + n[0] * w, Math.max(0, y), z + d[1] * g + n[1] * w];
      };
      return { i, P, far: view([x, 0, z])[2] };
    })
    .filter((t) => pr(t.P(0, 0, 0))[1] > 70)
    .sort((a, b) => b.far - a.far);
  const zs = all.map((t) => t.far),
    zf = Math.max(...zs),
    zn = Math.min(...zs);
  all.forEach(({ i, P, far }) => {
    const h = wide / 2,
      near = (zf - far) / (zf - zn),
      base = 0.14 + 0.36 * near,
      big = 1 - 0.55 * (1 - near),
      faces = [
        [
          "back",
          [
            P(-thick / 2, 0, -h),
            P(-thick / 2, 0, h),
            P(-thick / 2, tall, h),
            P(-thick / 2, tall, -h),
          ],
        ],
        [
          "front",
          [P(thick / 2, 0, h), P(thick / 2, 0, -h), P(thick / 2, tall, -h), P(thick / 2, tall, h)],
        ],
        [
          "l",
          [
            P(thick / 2, 0, -h),
            P(-thick / 2, 0, -h),
            P(-thick / 2, tall, -h),
            P(thick / 2, tall, -h),
          ],
        ],
        [
          "r",
          [P(-thick / 2, 0, h), P(thick / 2, 0, h), P(thick / 2, tall, h), P(-thick / 2, tall, h)],
        ],
        [
          "top",
          [
            P(-thick / 2, tall, -h),
            P(-thick / 2, tall, h),
            P(thick / 2, tall, h),
            P(thick / 2, tall, -h),
          ],
        ],
      ];
    rw_on(
      f,
      0.0,
      0.03,
      10,
      (c) => {
        poly(
          c,
          [
            P(-0.2, 0, -h - 0.06),
            P(-0.2, 0, h + 0.06),
            P(0.34 + th[i], 0, h + 0.06),
            P(0.34 + th[i], 0, -h - 0.06),
          ].map((p) => pr([p[0], 0, p[2]]))
        );
        c.fill();
      },
      { ink: null, art: false }
    );
    for (const [name, q] of faces) {
      const S = q.map(pr);
      let area = 0;
      S.forEach((p, j) => {
        const r = S[(j + 1) % 4];
        area += p[0] * r[1] - r[0] * p[1];
      });
      const e1 = view(q[0]),
        e2 = view(q[1]),
        e3 = view(q[3]),
        a = e2.map((t, j) => t - e1[j]),
        b = e3.map((t, j) => t - e1[j]),
        nn = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        L = Math.hypot(...nn),
        mid = rw_mid([0, 1, 2, 3].map((j) => view(q[j]))),
        eye = [e1[0] + (a[0] + b[0]) / 2, e1[1] + (a[1] + b[1]) / 2, e1[2] + (a[2] + b[2]) / 2];
      let dot = (nn[0] * eye[0] + nn[1] * eye[1] + nn[2] * eye[2]) / L;
      const cen = view(P(0, tall / 2, 0)),
        out =
          (nn[0] * (eye[0] - cen[0]) + nn[1] * (eye[1] - cen[1]) + nn[2] * (eye[2] - cen[2])) / L,
        sg = out > 0 ? 1 : -1;
      dot *= sg;
      if (dot >= 0) continue;
      const n = nn.map((t) => (t / L) * sg),
        K = 0.0021;
      rw_facet(
        f,
        S,
        base + (name === "top" ? 0.05 : 0),
        Math.max(-1.6, Math.min(1.6, -n[0] / Math.max(0.35, -n[2]))) * K,
        Math.max(-1.6, Math.min(1.6, n[1] / Math.max(0.35, -n[2]))) * K,
        { ink: 1.6 + 2.2 * near }
      );
      if (name === "top")
        f.lay(
          (c) => {
            inField(c);
            poly(c, S);
            c.fill();
          },
          { h: 0.01, w: 2, art: true, ink: "fill" }
        );
      if (name === "back" || name === "front") {
        const u = name === "back" ? -thick / 2 : thick / 2,
          dots = [
            [tall * 0.75, (i % 6) + 1],
            [tall * 0.25, ((i + 1) % 6) + 1],
          ];
        f.lay(
          (c) => {
            inField(c);
            for (const [v0, k] of dots)
              for (const [px, py] of pips[k]) {
                const o = range(16).map((j) =>
                  pr(
                    P(
                      u,
                      v0 + py * 0.2 + 0.068 * Math.sin((j / 16) * PI2),
                      px * 0.21 + 0.068 * Math.cos((j / 16) * PI2)
                    )
                  )
                );
                poly(c, o);
                c.fill();
              }
          },
          { h: 0.14 * big, w: 9 * big, mode: "cut", eng: true, ink: "fill" }
        );
        f.lay(
          (c) => {
            inField(c);
            stroke(c, 7 * big, [pr(P(u, tall / 2, -h * 0.78)), pr(P(u, tall / 2, h * 0.78))]);
          },
          { h: 0.1 * big, w: 3, mode: "cut", eng: true, ink: "fill" }
        );
      }
    }
  });
}
Object.assign(SKILLS, {
  rw_central: {
    name: "Central ideas",
    domain: "Information and Ideas",
    art: rw_central,
    c: [520, 180],
    start: [520, 180],
  },
  rw_quote: {
    name: "Textual evidence: quotations",
    domain: "Information and Ideas",
    art: rw_quote,
    c: [616, 424],
    start: [196, 290],
  },
  rw_research: {
    name: "Textual evidence: research",
    domain: "Information and Ideas",
    art: rw_research,
    c: [520, 262],
    start: [520, 262],
  },
  rw_tables: {
    name: "Quantitative evidence: tables",
    domain: "Information and Ideas",
    art: rw_tables,
    c: [652, 670],
    start: [652, 700],
  },
  rw_graphs: {
    name: "Quantitative evidence: graphs",
    domain: "Information and Ideas",
    art: rw_graphs,
    c: [652, 300],
    start: [178, 800],
  },
  rw_findings: {
    name: "Inferences: research findings",
    domain: "Information and Ideas",
    art: rw_findings,
    c: [642, 346],
    start: [250, 1000],
  },
  rw_precise: {
    name: "Words in context: precise word",
    domain: "Craft and Structure",
    art: rw_precise,
    c: [452, 288],
    start: [452, 288],
  },
  rw_vocab: {
    name: "Words in context: advanced vocabulary",
    domain: "Craft and Structure",
    art: rw_vocab,
    c: [456, 690],
    start: [456, 400],
  },
  rw_purpose: {
    name: "Purpose of a text",
    domain: "Craft and Structure",
    art: rw_purpose,
    c: [520, 628],
    start: [520, 628],
  },
  rw_function: {
    name: "Function of a sentence",
    domain: "Craft and Structure",
    art: rw_function,
    c: [462, 692],
    start: [784, 258],
  },
  rw_compare: {
    name: "Cross-text connections: comparing",
    domain: "Craft and Structure",
    art: rw_compare,
    c: [522, 560],
    start: [522, 565],
  },
  rw_respond: {
    name: "Cross-text connections: responding",
    domain: "Craft and Structure",
    art: rw_respond,
    c: [262, 420],
    start: [262, 690],
  },
  rw_simdiff: {
    name: "Rhetorical synthesis: similarities and differences",
    domain: "Expression of Ideas",
    art: rw_simdiff,
    c: [490, 560],
    start: [490, 560],
  },
  rw_study: {
    name: "Rhetorical synthesis: presenting a study",
    domain: "Expression of Ideas",
    art: rw_study,
    c: [676, 356],
    start: [676, 610],
  },
  rw_goal: {
    name: "Rhetorical synthesis: meeting a goal",
    domain: "Expression of Ideas",
    art: rw_goal,
    c: [656, 398],
    start: [138, 756],
  },
  rw_contrast: {
    name: "Transitions: contrast",
    domain: "Expression of Ideas",
    art: rw_contrast,
    c: [520, 640],
    start: [520, 960],
  },
  rw_cause: {
    name: "Transitions: cause and sequence",
    domain: "Expression of Ideas",
    art: rw_cause,
    c: [300, 860],
    start: [220, 900],
  },
});
