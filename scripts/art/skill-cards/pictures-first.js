// More cards. Each picture is the skill itself, or a thing that works the way the skill does.
const RAD = Math.PI / 180,
  PI2 = Math.PI * 2;
const poly = (c, ps, close = true) => {
  c.beginPath();
  ps.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  if (close) c.closePath();
};
const LINE = (w, o = {}) => ({ h: 0.42, w: w / 2, ink: "fill", art: true, ...o });
const EDGE = (base, h = 0.18, w = 9, o = {}) => ({
  h,
  w,
  mode: "over",
  base,
  art: true,
  ink: "edge",
  ...o,
});
const arrowAt = (c, x, y, a, s = 1) => {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(20 * s, 0);
  c.quadraticCurveTo(-8 * s, -7 * s, -26 * s, -19 * s);
  c.quadraticCurveTo(-17 * s, 0, -26 * s, 19 * s);
  c.quadraticCurveTo(-8 * s, 7 * s, 20 * s, 0);
  c.fill();
  c.restore();
};
const stroke = (c, w, ps) => {
  c.lineWidth = w;
  poly(c, ps, false);
  c.stroke();
};
const range = (n) => Array.from({ length: n }, (_, i) => i);
/** far hills, each a clean ridge with cut faces */
function hills(f, rows) {
  rows.forEach(([pts, base, cuts], k) => {
    f.lay(
      (c) => {
        inField(c);
        poly(c, [[60, 1130], [60, pts[0][1]], ...pts, [980, pts[pts.length - 1][1]], [980, 1130]]);
        c.fill();
      },
      { h: 0.1, w: 44, shape: "bevel", mode: "over", base, art: true, ink: "edge", inkW: 2.4 }
    );
    if (cuts)
      f.lay(
        (c) => {
          inField(c);
          cuts.forEach((q) => stroke(c, 5, q));
        },
        { h: 0.06, w: 2.6, mode: "cut", eng: true }
      );
  });
}
const waves = (f, y0, y1, n, base) => {
  seed = 23;
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, y0, 920, 1130 - y0);
      c.fill();
    },
    { h: 0.02, w: 4, mode: "over", base, art: true }
  );
  f.lay(
    (c) => {
      inField(c);
      for (let k = 0; k < n; k++) {
        const y = y0 + 16 + ((y1 - y0) * k * (k + 6)) / (n * (n + 6));
        c.lineWidth = 3 + k * 0.4;
        for (let q = 0; q < 6; q++) {
          const x = ran(60, 900),
            L = ran(60, 190);
          c.beginPath();
          for (let i = 0; i <= 26; i++) {
            const u = i / 26;
            c.lineTo(x + L * u, y - Math.abs(Math.sin(u * Math.PI * 2.5)) * (4 + 0.7 * k));
          }
          c.stroke();
        }
      }
    },
    { h: 0.12, w: 3.4, art: true, ink: "fill" }
  );
};

/* ---- Slope and rate of change: a mountain railway that climbs 3 for every 4 along ---- */
function slope(f) {
  const u = 146,
    A = [214, 916],
    B = [A[0] + 4 * u, A[1] - 3 * u],
    C = [B[0], A[1]],
    k = -0.75,
    on = (x, o = 0) => [x, A[1] + k * (x - A[0]) + o];
  hills(f, [
    [
      [
        [60, 470],
        [150, 400],
        [232, 300],
        [276, 330],
        [330, 250],
        [410, 360],
        [470, 330],
        [580, 430],
        [700, 470],
        [980, 520],
      ],
      0,
      [
        [
          [232, 300],
          [222, 370],
          [250, 430],
        ],
        [
          [330, 250],
          [318, 330],
          [352, 390],
          [336, 460],
        ],
        [
          [276, 330],
          [282, 400],
        ],
        [
          [470, 330],
          [466, 390],
          [500, 440],
        ],
      ],
    ],
  ]);
  f.lay(
    (c) => {
      inField(c);
      poly(c, [on(40, 34), on(1000, 34), [1000, 1130], [40, 1130]]);
      c.fill();
    },
    { h: 0.12, w: 16, shape: "bevel", mode: "over", base: 0.14, art: true, ink: "edge" }
  ); // the mountainside
  f.lay(
    (c) => {
      inField(c);
      poly(c, [on(40, 60), on(1000, 60), [1000, 1130], [40, 1130]]);
      c.clip();
      seed = 5;
      for (let r = 0; r < 9; r++)
        for (let q = 0; q < 14; q++) {
          const x = 40 + q * 74 + ran(-16, 16),
            y = on(x, 96 + r * 74)[1] + ran(-9, 9),
            w = ran(34, 66);
          stroke(c, 4, [
            [x, y],
            [x + w * 0.45, y + ran(-20, -34)],
            [x + w, y + ran(-52, -38)],
          ]);
        }
    },
    { h: 0.05, w: 2.4, mode: "cut" }
  );
  f.lay(
    (c) => {
      poly(c, [A, B, C]);
      c.fill();
    },
    { h: 0.07, w: 9, mode: "over", base: 0.3, art: true, ink: "edge" }
  ); // the step it climbs
  f.lay(
    (c) => {
      poly(c, [A, B, C]);
      c.clip();
      for (let i = 1; i < 4; i++)
        stroke(c, 5, [
          [A[0] + i * u, 380],
          [A[0] + i * u, 960],
        ]);
      for (let i = 1; i < 3; i++)
        stroke(c, 5, [
          [160, A[1] - i * u],
          [900, A[1] - i * u],
        ]);
    },
    { h: 0.07, w: 2.6, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 8;
      c.strokeRect(C[0] - 40, C[1] - 40, 40, 40);
    },
    { h: 0.16, w: 4, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      inField(c);
      for (let x = 60; x < 1000; x += 32) {
        const [X, Y] = on(x, 2);
        c.save();
        c.translate(X, Y);
        c.rotate(Math.atan(k));
        rr(c, -8, -4, 16, 32, 3);
        c.fill();
        c.restore();
      }
    },
    EDGE(0.34, 0.12, 5)
  ); // the sleepers, then the rail
  f.lay(
    (c) => {
      inField(c);
      stroke(c, 17, [on(40, -4), on(1000, -4)]);
    },
    { h: 0.32, w: 8.5, mode: "over", base: 0.42, art: true, ink: "fill" }
  );
  f.lay((c) => {
    stroke(c, 17, [A, C, B]);
  }, LINE(17));
  f.lay(
    (c) => {
      arrowAt(c, C[0] - 26, C[1], 0, 1.35);
      arrowAt(c, B[0], B[1] + 60, -Math.PI / 2, 1.35);
    },
    { h: 0.2, w: 9, art: true, ink: "fill" }
  );
  const at = on(470, -14);
  const car = (d) => (c) => {
    c.save();
    c.translate(...at);
    c.rotate(Math.atan(k));
    d(c);
    c.restore();
  }; // the car, built like the real ones: stepped floor, level windows
  f.lay(
    car((c) => {
      rr(c, -128, -128, 256, 108, 14);
      c.fill();
    }),
    EDGE(0.5, 0.2, 12)
  );
  f.lay(
    car((c) => {
      rr(c, -142, -150, 284, 28, 12);
      c.fill();
    }),
    EDGE(0.62, 0.16, 11)
  );
  f.lay(
    car((c) => {
      rr(c, -130, -26, 260, 14, 4);
      c.fill();
    }),
    EDGE(0.62, 0.1, 6)
  );
  f.lay(
    car((c) => {
      for (let i = 0; i < 5; i++) {
        rr(c, -114 + i * 47, -110, 37, 46, 6);
        c.fill();
      }
    }),
    { h: 0.14, w: 5, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(
    car((c) => {
      c.lineWidth = 4;
      stroke(c, 4, [
        [-116, -48],
        [116, -48],
      ]);
      stroke(c, 4, [
        [-116, -38],
        [116, -38],
      ]);
    }),
    { h: 0.06, w: 2, mode: "cut" }
  );
  f.lay(
    car((c) => {
      for (const x of [-84, -34, 34, 84]) {
        c.beginPath();
        c.arc(x, -8, 17, 0, 7);
        c.fill();
      }
    }),
    EDGE(0.6, 0.18, 10)
  );
  f.lay(
    car((c) => {
      for (const x of [-84, -34, 34, 84]) {
        c.beginPath();
        c.arc(x, -8, 6, 0, 7);
        c.fill();
      }
    }),
    { h: 0.1, w: 5, mode: "cut" }
  );
  pine(f, 884, 372, 190, 0.4);
  pine(f, 938, 340, 150, 0.36);
  label(f, "4", A[0] + 2 * u, A[1] + 84, 88);
  label(f, "3", C[0] + 54, (B[1] + C[1]) / 2 + 28, 88);
}

/* ---- Percentages: a hundred parts, thirty-five of them lifted out ---- */
function percent(f) {
  const X = 520,
    Y = 588,
    N = 100,
    P = 35,
    a = (i) => -90 * RAD + (i / N) * PI2,
    mid = a(P / 2),
    ox = 30 * Math.cos(mid),
    oy = 30 * Math.sin(mid);
  const seg = (c, i, r0, r1, g, x = 0, y = 0) => {
    c.beginPath();
    c.arc(X + x, Y + y, r1, a(i) + g / r1, a(i + 1) - g / r1);
    c.arc(X + x, Y + y, r0, a(i + 1) - g / r0, a(i) + g / r0, true);
    c.closePath();
    c.fill();
  };
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, 402, 0, 7);
      c.arc(X, Y, 366, 7, 0, true);
      c.fill("evenodd");
    },
    { h: 0.12, w: 7, art: true }
  );
  f.lay(
    (c) => {
      for (let i = 0; i < N; i++) {
        const q = a(i),
          l = i % 25 === 0 ? 30 : i % 5 === 0 ? 24 : 13;
        stroke(c, i % 25 === 0 ? 8 : i % 5 === 0 ? 6 : 4, [
          [X + 369 * Math.cos(q), Y + 369 * Math.sin(q)],
          [X + (369 + l) * Math.cos(q), Y + (369 + l) * Math.sin(q)],
        ]);
      }
    },
    { h: 0.12, w: 3, mode: "cut", eng: true, ink: "fill" }
  );
  for (const [r0, r1] of [
    [186, 262],
    [268, 338],
  ])
    f.lay(
      (c) => {
        for (let i = P; i < N; i++) seg(c, i, r0, r1, 2.2);
      },
      { h: 0.16, w: 6, art: true, ink: "edge", inkW: 1.5 }
    );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(X + ox, Y + oy);
      c.arc(X + ox, Y + oy, 344, a(0), a(P));
      c.closePath();
      c.fill();
    },
    { h: 0.1, w: 10, mode: "over", base: 0.3, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      for (let i = 0; i < P; i++) {
        seg(c, i, 186, 262, 2.2, ox, oy);
        seg(c, i, 268, 338, 2.2, ox, oy);
      }
    },
    { h: 0.3, w: 8, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, 172, 0, 7);
      c.fill();
    },
    { h: 0.2, w: 20, mode: "over", base: 0.42, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 5;
      c.beginPath();
      c.arc(X, Y, 148, 0, 7);
      c.stroke();
    },
    { h: 0.1, w: 2.5, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      c.font = "660 122px Hanken";
      c.textAlign = "center";
      c.letterSpacing = "-4px";
      c.fillText("35%", X - 2, Y + 43);
    },
    { h: 0.34, w: 8, ink: "fill", art: true }
  );
}

/* ---- Volume and surface area: Archimedes' own proof, a ball that just fits its drum ---- */
function volume(f) {
  const X = 470,
    Y = 520,
    R = 262,
    E = 62,
    T = Y - R,
    B = Y + R;
  f.lay(
    (c) => {
      c.beginPath();
      c.ellipse(X, T, R + 8, E, 0, Math.PI, 0);
      c.lineTo(X + R + 8, B);
      c.ellipse(X, B, R + 8, E, 0, 0, Math.PI);
      c.closePath();
      c.fill();
    },
    { h: 0.13, w: 90, mode: "over", base: 0.02, art: true }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, R - 6, 0, 7);
      c.fill();
    },
    { h: 0.95, w: R - 6, mode: "over", base: 0.08, art: true, ink: "edge" }
  ); // a true ball
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, R - 7, 0, 7);
      c.clip();
      c.lineWidth = 4.5;
      for (let i = -3; i <= 3; i++) {
        const s = Math.sin(i * 22 * RAD),
          k = Math.cos(i * 22 * RAD);
        c.beginPath();
        c.ellipse(X, Y - (R - 6) * s, (R - 6) * k, (R - 6) * k * 0.24, 0, 0, Math.PI);
        c.stroke();
      }
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        c.ellipse(
          X,
          Y,
          Math.abs((R - 6) * Math.sin(i * 25 * RAD)) + 0.5,
          R - 6,
          0,
          i < 0 ? 90 * RAD : -90 * RAD,
          i < 0 ? 270 * RAD : 90 * RAD
        );
        c.stroke();
      }
    },
    { h: 0.07, w: 2.3, mode: "cut", eng: true }
  );
  f.lay((c) => {
    c.lineWidth = 13;
    c.beginPath();
    c.ellipse(X, T, R + 6, E, 0, 0, 7);
    c.stroke();
    c.beginPath();
    c.ellipse(X, B, R + 6, E, 0, 0, Math.PI);
    c.stroke();
    stroke(c, 13, [
      [X - R - 6, T],
      [X - R - 6, B],
    ]);
    stroke(c, 13, [
      [X + R + 6, T],
      [X + R + 6, B],
    ]);
  }, LINE(13));
  f.lay(
    (c) => {
      c.lineWidth = 7;
      c.setLineDash([16, 18]);
      c.beginPath();
      c.ellipse(X, B, R + 6, E, 0, Math.PI, 0);
      c.stroke();
    },
    { h: 0.16, w: 3.5, art: true, ink: "fill" }
  );
  f.lay((c) => {
    stroke(c, 13, [
      [X, Y],
      [X + R - 8, Y],
    ]);
    c.beginPath();
    c.arc(X, Y, 17, 0, 7);
    c.fill();
  }, LINE(13));
  label(f, "r", X + R / 2 - 6, Y - 26, 82);
  f.lay(
    (c) => {
      stroke(c, 8, [
        [X + R + 78, T + 22],
        [X + R + 78, B - 22],
      ]);
      arrowAt(c, X + R + 78, T + 14, -Math.PI / 2, 1.1);
      arrowAt(c, X + R + 78, B - 14, Math.PI / 2, 1.1);
      stroke(c, 6, [
        [X + R + 46, T],
        [X + R + 110, T],
      ]);
      stroke(c, 6, [
        [X + R + 46, B],
        [X + R + 110, B],
      ]);
    },
    { h: 0.26, w: 5, art: true, ink: "fill" }
  );
  label(f, "2r", X + R + 134, Y + 26, 78);
  // the ball's volume, set out properly
  const y = 1000;
  f.lay(
    (c) => {
      c.lineWidth = 1.6;
      c.textAlign = "left";
      const w = (t, x, yy, s, it = true) => {
        c.font = `${it ? "italic " : ""}400 ${s}px Stix`;
        c.fillText(t, x, yy);
        c.strokeText(t, x, yy);
      };
      w("V", 300, y, 92);
      w("=", 384, y, 84, false);
      w("4", 470, y - 34, 62, false);
      w("3", 470, y + 36, 62, false);
      w("π", 520, y, 92, false);
      w("r", 580, y, 92);
      w("3", 624, y - 40, 54, false);
      stroke(c, 6, [
        [462, y - 20],
        [508, y - 20],
      ]);
    },
    { h: 0.34, w: 5, ink: "fill", art: true }
  );
}

/* ---- Right triangle trigonometry: the boat, the light, and the angle between them ---- */
function lighthouse(f) {
  const A = [186, 884],
    C = [742, 884],
    B = [742, 330],
    tower = (y) => 40 + (34 * (y - 330)) / 520;
  hills(f, [
    [
      [
        [60, 780],
        [180, 756],
        [300, 712],
        [420, 744],
        [560, 716],
        [700, 752],
        [980, 730],
      ],
      0,
      null,
    ],
  ]);
  waves(f, 892, 1086, 9, 0.1);
  // the rock it stands on
  [
    [
      [560, 900],
      [600, 846],
      [650, 838],
      [676, 800],
      [820, 796],
      [858, 834],
      [908, 842],
      [960, 900],
      [980, 1130],
      [520, 1130],
    ],
    [
      [520, 1000],
      [566, 948],
      [628, 940],
      [664, 902],
      [812, 908],
      [862, 936],
      [930, 944],
      [980, 1000],
      [980, 1130],
      [500, 1130],
    ],
  ].forEach((p, k) => {
    f.lay(
      (c) => {
        inField(c);
        poly(c, p);
        c.fill();
      },
      { h: 0.2, w: 26, shape: "bevel", mode: "over", base: 0.22 + 0.1 * k, art: true, ink: "edge" }
    );
    f.lay(
      (c) => {
        inField(c);
        seed = 3 + k;
        for (let i = 1; i < p.length - 2; i++) {
          const [x, y] = p[i];
          stroke(c, 4, [
            [x, y + 6],
            [x + ran(-18, 14), y + 44],
            [x + ran(-14, 22), y + 88],
          ]);
        }
      },
      { h: 0.07, w: 2.4, mode: "cut" }
    );
  });
  const body = (c) => {
    c.beginPath();
    for (let y = 330; y <= 850; y += 10) c.lineTo(B[0] + tower(y), y);
    for (let y = 850; y >= 330; y -= 10) c.lineTo(B[0] - tower(y), y);
    c.closePath();
  };
  f.lay(
    (c) => {
      body(c);
      c.fill();
    },
    { h: 0.4, w: 62, mode: "over", base: 0.34, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      body(c);
      c.clip();
      for (let y = 356, k = 0; y < 850; y += 29, k++) {
        stroke(c, 3, [
          [600, y],
          [880, y],
        ]);
        for (let q = -3; q <= 3; q++)
          stroke(c, 3, [
            [B[0] + (q + (k % 2) / 2) * 27, y],
            [B[0] + (q + (k % 2) / 2) * 27, y + 29],
          ]);
      }
    },
    { h: 0.06, w: 1.8, mode: "cut" }
  );
  f.lay(
    (c) => {
      body(c);
      c.clip();
      c.fillRect(600, 452, 280, 74);
      c.fillRect(600, 640, 280, 82);
    },
    { h: 0.07, w: 6, art: true, ink: "edge", eng: true }
  );
  f.lay(
    (c) => {
      for (const y of [574, 764]) {
        c.beginPath();
        c.moveTo(B[0] - 13, y + 38);
        c.lineTo(B[0] - 13, y);
        c.arc(B[0], y, 13, Math.PI, 0);
        c.lineTo(B[0] + 13, y + 38);
        c.fill();
      }
    },
    { h: 0.16, w: 5, mode: "cut", eng: true, ink: "fill" }
  );
  const R =
    (x, y, w, h, r = 4) =>
    (c) => {
      rr(c, x, y, w, h, r);
      c.fill();
    };
  f.lay(R(672, 314, 140, 20), EDGE(0.66, 0.16, 8));
  f.lay(
    (c) => {
      for (let i = 0; i <= 8; i++)
        stroke(c, 5, [
          [678 + i * 16, 314],
          [678 + i * 16, 284],
        ]);
      stroke(c, 7, [
        [674, 282],
        [810, 282],
      ]);
    },
    { h: 0.3, w: 3.5, mode: "over", base: 0.5, art: true, ink: "fill" }
  );
  f.lay(R(708, 226, 68, 88), EDGE(0.4, 0.22, 26));
  f.lay(
    (c) => {
      for (let i = 0; i < 3; i++) {
        rr(c, 714 + i * 20, 234, 16, 72, 3);
        c.fill();
      }
    },
    { h: 0.1, w: 5, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(694, 228);
      c.bezierCurveTo(706, 190, 730, 178, 736, 164);
      c.lineTo(748, 164);
      c.bezierCurveTo(754, 178, 778, 190, 790, 228);
      c.fill();
    },
    EDGE(0.6, 0.24, 20)
  );
  f.lay(
    (c) => {
      stroke(c, 7, [
        [742, 166],
        [742, 128],
      ]);
      c.beginPath();
      c.arc(742, 124, 9, 0, 7);
      c.fill();
    },
    { h: 0.3, w: 5, art: true, ink: "fill" }
  );
  // the triangle
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(...A);
      c.arc(A[0], A[1], 150, Math.atan2(B[1] - A[1], B[0] - A[0]), 0);
      c.closePath();
      c.fill();
    },
    { h: 0.12, w: 8, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      stroke(c, 16, [A, C]);
    },
    { h: 0.34, w: 8, mode: "over", base: 0.46, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      stroke(c, 16, [C, [742, 850]]);
    },
    { h: 0.34, w: 8, mode: "over", base: 0.6, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      stroke(c, 15, [A, [B[0] - 40, B[1] + 40]]);
    },
    { h: 0.4, w: 7.5, mode: "over", base: 0.3, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      stroke(c, 13, [[B[0], 340], C]);
    },
    { h: 0.22, w: 6.5, mode: "over", base: 0.74, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 8;
      c.strokeRect(C[0] - 42, C[1] - 42, 42, 42);
    },
    { h: 0.18, w: 4, mode: "over", base: 0.76, art: true, ink: "fill" }
  );
  // the boat: hull, mast, mainsail and jib
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(112, 888);
      c.lineTo(262, 888);
      c.quadraticCurveTo(244, 934, 206, 938);
      c.lineTo(150, 938);
      c.quadraticCurveTo(122, 930, 112, 888);
      c.fill();
    },
    EDGE(0.5, 0.22, 16)
  );
  f.lay(
    (c) => {
      stroke(c, 4, [
        [122, 902],
        [252, 902],
      ]);
      stroke(c, 4, [
        [130, 916],
        [244, 916],
      ]);
    },
    { h: 0.06, w: 2, mode: "cut" }
  );
  f.lay(
    (c) => {
      stroke(c, 8, [
        [178, 890],
        [178, 716],
      ]);
    },
    { h: 0.2, w: 4, mode: "over", base: 0.6, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(170, 726);
      c.quadraticCurveTo(128, 800, 108, 872);
      c.lineTo(170, 872);
      c.fill();
      c.beginPath();
      c.moveTo(186, 740);
      c.quadraticCurveTo(226, 812, 250, 872);
      c.lineTo(186, 872);
      c.fill();
    },
    EDGE(0.46, 0.2, 26)
  );
  label(f, "θ", A[0] + 196, A[1] - 44, 82);
  f.lay(
    (c) => {
      c.font = "560 56px Hanken";
      c.textAlign = "center";
      const w = (t, x, y, r = 0) => {
        c.save();
        c.translate(x, y);
        c.rotate(r);
        c.fillText(t, 0, 0);
        c.restore();
      };
      w("hyp", 398, 604, Math.atan2(B[1] - A[1], B[0] - A[0]));
      w("adj", 500, 858);
      w("opp", 868, 616);
    },
    { h: 0.34, w: 5, ink: "fill", art: true }
  );
}

/* ---- Exponential functions: a tree that doubles at every fork ---- */
function doubling(f) {
  seed = 31;
  const X = 442,
    L = [226, 180, 144, 110, 84],
    S = [0, 22, 14, 10, 7],
    tips = [],
    rows = [];
  const G = 1010;
  hills(f, [
    [
      [
        [60, 1000],
        [240, 980],
        [500, 972],
        [760, 984],
        [980, 1000],
      ],
      0.02,
      null,
    ],
  ]);
  const grow = (x, y, a, k) => {
    const l = L[k],
      x1 = x + l * Math.sin(a),
      y1 = y - l * Math.cos(a),
      w0 = 50 / 1.52 ** k,
      w1 = 50 / 1.52 ** (k + 1);
    const bend = 9 * Math.sin(a * 2 + k);
    f.lay(
      (c) => {
        const nx = Math.cos(a),
          ny = Math.sin(a),
          m = [(x + x1) / 2 + nx * bend, (y + y1) / 2 + ny * bend];
        c.beginPath();
        c.moveTo(x - (nx * w0) / 2, y - (ny * w0) / 2);
        c.quadraticCurveTo(
          m[0] - (nx * (w0 + w1)) / 4,
          m[1] - (ny * (w0 + w1)) / 4,
          x1 - (nx * w1) / 2,
          y1 - (ny * w1) / 2
        );
        c.arc(x1, y1, w1 / 2, a + Math.PI, a, false);
        c.quadraticCurveTo(
          m[0] + (nx * (w0 + w1)) / 4,
          m[1] + (ny * (w0 + w1)) / 4,
          x + (nx * w0) / 2,
          y + (ny * w0) / 2
        );
        c.closePath();
        c.fill();
      },
      {
        h: 0.34 - 0.03 * k,
        w: w0 / 2,
        mode: "over",
        base: 0.2,
        art: true,
        ink: k > 1 ? "fill" : "edge",
      }
    );
    if (k < 2)
      f.lay(
        (c) => {
          for (let i = -2; i <= 2; i++)
            stroke(c, 2.6, [
              [x + (i * w0) / 7, y - 6],
              [x + (i * w0) / 8 + (x1 - x) * 0.45 + ran(-3, 3), y + (y1 - y) * 0.45],
              [x1 + (i * w1) / 7, y1 + 10],
            ]);
        },
        { h: 0.05, w: 1.5, mode: "cut" }
      );
    (rows[k] ??= []).push(y1);
    if (k === 4) return tips.push([x1, y1, a]);
    grow(x1, y1, a - S[k + 1] * RAD, k + 1);
    grow(x1, y1, a + S[k + 1] * RAD, k + 1);
  };
  f.lay(
    (c) => {
      for (const [d, l] of [
        [-1, 120],
        [1, 130],
        [-0.45, 84],
        [0.5, 90],
      ]) {
        c.beginPath();
        c.moveTo(X - 24, G - 26);
        c.quadraticCurveTo(X + d * 30, G + 4, X + d * l, G + 34);
        c.quadraticCurveTo(X + d * 44, G + 24, X + 24, G - 22);
        c.fill();
      }
    },
    { h: 0.26, w: 13, mode: "over", base: 0.16, art: true, ink: "edge" }
  );
  grow(X, G, 0, 0);
  for (const [x, y, a] of tips)
    for (const d of [-0.75, 0, 0.75]) {
      const s = d ? 0.78 : 1;
      f.lay(
        (c) => {
          c.save();
          c.translate(x, y);
          c.rotate(a + d);
          c.beginPath();
          c.moveTo(0, 4);
          c.bezierCurveTo(-24 * s, -14 * s, -19 * s, -48 * s, 0, -66 * s);
          c.bezierCurveTo(19 * s, -48 * s, 24 * s, -14 * s, 0, 4);
          c.fill();
          c.restore();
        },
        { h: 0.22, w: 13, mode: "over", base: d ? 0.34 : 0.4, art: true, ink: "edge" }
      );
      f.lay(
        (c) => {
          c.save();
          c.translate(x, y);
          c.rotate(a + d);
          stroke(c, 3, [
            [0, 0],
            [0, -54 * s],
          ]);
          for (const q of [-18, -32]) {
            stroke(c, 2.2, [
              [0, q * s],
              [-10 * s, (q - 9) * s],
            ]);
            stroke(c, 2.2, [
              [0, q * s],
              [10 * s, (q - 9) * s],
            ]);
          }
          c.restore();
        },
        { h: 0.07, w: 1.6, mode: "cut", eng: true }
      );
    }
  // how many there are at each height
  const at = [900, 690, 556, 446, 352];
  at.forEach((y, k) => label(f, String(2 ** k), 898, y + 22, 70));
  f.lay(
    (c) => {
      c.lineWidth = 3.5;
      c.setLineDash([3, 15]);
      at.forEach((y, k) =>
        stroke(c, 5, [
          [[500, 560, 640, 730, 800][k], y],
          [856, y],
        ])
      );
    },
    { h: 0.18, w: 2.6, art: true, ink: "fill" }
  );
}

/* ---- Words in context: one word, read by what stands round it ---- */
function lens(f) {
  const lines = [
      "She gave a light",
      "answer to a heavy",
      "question. Then the",
      "light in the hall",
      "went out, and she",
      "carried her light",
      "bag up the stairs",
      "in the dark.",
    ],
    X = 498,
    Y = 486,
    R = 214;
  f.lay(
    (c) => {
      inField(c);
      c.save();
      c.translate(520, 588);
      c.rotate(-0.05);
      rr(c, -386, -450, 772, 912, 10);
      c.fill();
      c.restore();
    },
    { h: 0.1, w: 10, mode: "over", base: 0.04, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      c.save();
      c.translate(520, 588);
      c.rotate(-0.05);
      c.font = "400 82px Stix";
      c.lineWidth = 1.4;
      lines.forEach((t, i) => {
        c.fillText(t, -336, -352 + i * 108);
        c.strokeText(t, -336, -352 + i * 108);
      });
      c.restore();
    },
    { h: 0.1, w: 4, mode: "cut", eng: true, ink: "fill" }
  );
  const H = [X + R * 0.72, Y + R * 0.72];
  const hd = (d) => (c) => {
    c.save();
    c.translate(...H);
    c.rotate(45 * RAD);
    d(c);
    c.restore();
  };
  f.lay(
    hd((c) => {
      rr(c, 6, -20, 66, 40, 8);
      c.fill();
    }),
    EDGE(0.4, 0.3, 20)
  );
  f.lay(
    hd((c) => {
      c.beginPath();
      c.moveTo(66, -30);
      c.bezierCurveTo(130, -44, 240, -44, 322, -30);
      c.quadraticCurveTo(346, 0, 322, 30);
      c.bezierCurveTo(240, 44, 130, 44, 66, 30);
      c.closePath();
      c.fill();
    }),
    EDGE(0.42, 0.42, 38)
  );
  f.lay(
    hd((c) => {
      for (const x of [92, 106, 296, 310])
        stroke(c, 5, [
          [x, -44],
          [x, 44],
        ]);
    }),
    { h: 0.1, w: 2.6, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, R - 24, 0, 7);
      c.fill();
    },
    { h: 0.3, w: R - 24, mode: "over", base: 0.24, art: true }
  ); // the glass: a low dome, the word swelling in it
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(X, Y, R - 26, 0, 7);
      c.clip();
      c.font = "400 182px Stix";
      c.lineWidth = 3;
      c.textAlign = "center";
      c.fillText("light", X, Y + 52);
      c.strokeText("light", X, Y + 52);
    },
    { h: 0.34, w: 9, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 34;
      c.beginPath();
      c.arc(X, Y, R - 4, 0, 7);
      c.stroke();
    },
    { h: 0.36, w: 17, mode: "over", base: 0.44, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 5;
      c.beginPath();
      c.arc(X, Y, R - 4, 0, 7);
      c.stroke();
    },
    { h: 0.1, w: 2.5, mode: "cut", eng: true }
  );
}

/* ---- Inferences: completing an argument: every stone is laid but the one that must come next ---- */
function keystone(f) {
  const X = 520,
    Y = 760,
    R0 = 250,
    R1 = 384,
    n = 13,
    k = 6,
    a = (i) => Math.PI + (Math.PI * i) / n;
  seed = 9;
  hills(f, [
    [
      [
        [60, 640],
        [160, 600],
        [250, 520],
        [320, 566],
        [420, 500],
        [520, 560],
        [640, 486],
        [740, 560],
        [850, 510],
        [980, 590],
      ],
      0,
      [
        [
          [250, 520],
          [244, 580],
          [272, 630],
        ],
        [
          [640, 486],
          [630, 560],
          [662, 620],
        ],
        [
          [850, 510],
          [846, 580],
        ],
      ],
    ],
    [
      [
        [60, 860],
        [300, 820],
        [520, 850],
        [760, 816],
        [980, 852],
      ],
      0.08,
      null,
    ],
  ]);
  for (const s of [-1, 1])
    for (let r = 0; r < 8; r++) {
      let x = 0;
      const y = Y + 4 + r * 45;
      while (x < 134) {
        const w = Math.min(134 - x, r % 2 ? [60, 74][x ? 1 : 0] : [78, 56][x ? 1 : 0]);
        f.lay(
          (c) => {
            inField(c);
            rr(c, X + s * (R0 + x + w / 2) - w / 2 + 2, y + 2, w - 4, 41, 6);
            c.fill();
          },
          EDGE(0.3 + ran(-0.03, 0.03), 0.22, 11)
        );
        x += w;
      }
    }
  for (const s of [-1, 1])
    f.lay(
      (c) => {
        rr(c, X + s * (R0 + 67) - 80, Y - 16, 160, 24, 5);
        c.fill();
      },
      EDGE(0.5, 0.16, 9)
    );
  range(n)
    .filter((i) => i !== k)
    .forEach((i) => {
      const g = 0.007;
      f.lay(
        (c) => {
          c.beginPath();
          c.arc(X, Y - 16, R1 + (i % 2 ? 0 : 10), a(i) + g, a(i + 1) - g);
          c.arc(X, Y - 16, R0, a(i + 1) - g, a(i) + g, true);
          c.closePath();
          c.fill();
        },
        EDGE(0.34 + ran(-0.02, 0.03), 0.26, 13)
      );
      f.lay(
        (c) => {
          c.save();
          c.translate(X, Y - 16);
          c.rotate((a(i) + a(i + 1)) / 2);
          for (let q = 0; q < 5; q++) {
            const r = ran(R0 + 24, R1 - 24),
              h = ran(-20, 20);
            stroke(c, 3, [
              [r, h],
              [r + ran(8, 22), h + ran(-5, 5)],
            ]);
          }
          c.restore();
        },
        { h: 0.05, w: 1.6, mode: "cut" }
      );
    });
  // the last stone, coming down into its place
  const lift = 128,
    w0 = R0 * Math.sin(Math.PI / n / 2) * 0.97,
    w1 = R1 * Math.sin(Math.PI / n / 2) * 0.97,
    yb = Y - 16 - R0 * 0.99,
    yt = Y - 16 - R1 - 14;
  f.lay(
    (c) => {
      c.lineWidth = 4;
      c.setLineDash([12, 13]);
      stroke(c, 6, [
        [X - w1 - 4, yt - lift + 164],
        [X - w1 - 4, yt - 4],
      ]);
      stroke(c, 6, [
        [X + w1 + 4, yt - lift + 164],
        [X + w1 + 4, yt - 4],
      ]);
    },
    { h: 0.16, w: 3, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      poly(c, [
        [X - w0, yb - lift],
        [X + w0, yb - lift],
        [X + w1, yt - lift],
        [X - w1, yt - lift],
      ]);
      c.fill();
    },
    { h: 0.34, w: 17, mode: "over", base: 0.44, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      for (const [x, y] of [
        [X, yt - lift + 50],
        [X - 17, yt - lift + 82],
        [X + 17, yt - lift + 82],
      ]) {
        c.beginPath();
        c.arc(x, y, 9.5, 0, 7);
        c.fill();
      }
    },
    { h: 0.2, w: 8, mode: "cut" }
  ); // therefore
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = 7;
      for (const s of [-1, 1]) {
        stroke(c, 7, [
          [X + s * (w1 - 12), yt - lift],
          [X, yt - lift - 92],
        ]);
      }
      stroke(c, 8, [
        [X, yt - lift - 92],
        [X, 60],
      ]);
      c.beginPath();
      c.arc(X, yt - lift - 94, 15, 0, 7);
      c.stroke();
    },
    { h: 0.26, w: 4, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      inField(c);
      for (let i = 0; i < 60; i++) {
        const x = ran(X - R0 + 8, X + R0 - 8),
          y = ran(1010, 1080);
        stroke(c, 4, [
          [x, y],
          [x + ran(-6, 6), y - ran(14, 30)],
        ]);
      }
    },
    { h: 0.14, w: 2.4, art: true, ink: "fill" }
  );
}

/* ---- Text structure: a shell, built chamber by chamber, each in proportion to the last ---- */
function nautilus(f) {
  const X = 408,
    Y = 512,
    b = Math.log(3) / PI2,
    r = (t) => 494 * Math.exp(b * t),
    at = (t, k = 1) => [X + r(t) * k * Math.cos(-t - 0.25), Y + r(t) * k * Math.sin(-t - 0.25)],
    inner = 1 / 3;
  const t0 = -5.2 * Math.PI,
    tE = -0.55;
  f.lay(
    (c) => {
      c.beginPath();
      for (let t = 0; t >= -PI2; t -= 0.04) c.lineTo(...at(t));
      c.closePath();
      c.fill();
    },
    { h: 0.1, w: 24, mode: "over", base: 0.04, art: true }
  );
  const N = 15;
  let t = tE;
  const step = 0.36; // the walls of the chambers, curved back like the real ones
  for (let i = 0; i < 38 && t - step > t0; i++, t -= step) {
    const u = t,
      v = t - step;
    const wall = (q, k0, k1) =>
      range(9).map((j) => {
        const k = k0 + ((k1 - k0) * j) / 8,
          m = Math.sin((Math.PI * (k - inner)) / (1 - inner));
        return at(q - 0.3 * m, k);
      });
    f.lay(
      (c) => {
        const g = Math.max(2, r(v) * 0.014);
        c.beginPath();
        for (let j = 0; j <= 10; j++) c.lineTo(...at(u - 0.035 - ((u - v - 0.07) * j) / 10, 0.965));
        wall(v + 0.035, 0.965, inner * 1.08).forEach((p) => c.lineTo(...p));
        for (let j = 10; j >= 0; j--)
          c.lineTo(...at(u - 0.035 - ((u - v - 0.07) * j) / 10, inner * 1.08));
        wall(u - 0.035, inner * 1.08, 0.965).forEach((p) => c.lineTo(...p));
        c.closePath();
        c.fill();
        if (g < 0) c.stroke();
      },
      {
        h: Math.min(0.34, 0.1 + r(v) / 1100),
        w: Math.max(5, r(v) * 0.15),
        art: true,
        ink: "edge",
        inkW: r(v) > 60 ? 2.6 : 1.4,
      }
    );
  }
  f.lay(
    (c) => {
      c.beginPath();
      for (let q = 0; q >= t0; q -= 0.05) {
        c.lineWidth = 1;
        c.lineTo(...at(q));
      }
      c.lineWidth = 15;
      c.stroke();
    },
    { h: 0.4, w: 7.5, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      for (let j = 0; j <= 12; j++) {
        const k = inner + ((1 - inner) * j) / 12;
        c.lineTo(...at(0.12 * Math.sin(Math.PI * ((k - inner) / (1 - inner))), k));
      }
      c.lineWidth = 15;
      c.stroke();
    },
    { h: 0.4, w: 7.5, art: true, ink: "fill" }
  ); // its mouth
  f.lay(
    (c) => {
      c.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        const q = -0.07 - i * 0.075;
        c.beginPath();
        for (let j = 1; j < 12; j++) {
          const k = inner + ((1 - inner) * j) / 12;
          c.lineTo(...at(q - 0.1 * Math.sin(Math.PI * ((k - inner) / (1 - inner))), k));
        }
        c.stroke();
      }
    },
    { h: 0.08, w: 3, mode: "cut", eng: true }
  );
}

/* ---- Boundaries: sentences: two whole fields, and the one mark that may join them ---- */
function gate(f) {
  seed = 17;
  hills(f, [
    [
      [
        [60, 420],
        [170, 380],
        [290, 300],
        [350, 336],
        [440, 276],
        [560, 350],
        [690, 290],
        [800, 352],
        [980, 330],
      ],
      0,
      [
        [
          [290, 300],
          [282, 360],
          [312, 410],
        ],
        [
          [440, 276],
          [430, 350],
          [466, 410],
        ],
        [
          [690, 290],
          [682, 360],
          [716, 420],
        ],
      ],
    ],
    [
      [
        [60, 560],
        [240, 520],
        [520, 548],
        [800, 516],
        [980, 556],
      ],
      0.08,
      null,
    ],
  ]);
  f.lay(
    (c) => {
      inField(c);
      for (const s of [-1, 1])
        for (let i = 0; i < 9; i++) {
          const x = 520 + s * (60 + i * 58);
          c.beginPath();
          c.moveTo(520 + s * (40 + i * 30), 556);
          c.quadraticCurveTo(x, 640, 520 + s * (90 + i * 96), 800);
          c.lineWidth = 7;
          c.stroke();
        }
    },
    { h: 0.08, w: 3.4, mode: "cut", eng: true }
  ); // furrows, each field its own
  pine(f, 190, 560, 190, 0.2);
  pine(f, 262, 566, 130, 0.2);
  pine(f, 852, 562, 170, 0.2);
  for (const s of [-1, 1])
    for (let r = 0; r < 6; r++) {
      let x = 236 + (r % 2) * 18;
      const y = 742 + r * 47;
      while (x < 480) {
        const w = ran(58, 104);
        f.lay(
          (c) => {
            inField(c);
            rr(c, 520 + s * (x + w / 2) - w / 2 + 2, y + ran(0, 4), w - 5, 42, 13);
            c.fill();
          },
          EDGE(0.3 + ran(-0.04, 0.04), 0.24, 14)
        );
        x += w;
      }
    } // dry stone walls
  for (const s of [-1, 1]) {
    const x = 520 + s * 232;
    range(8).forEach((r) =>
      f.lay(
        (c) => {
          rr(c, x - 48 + (r % 2) * 3, 566 + r * 58, 96 - (r % 2) * 6, 54, 6);
          c.fill();
        },
        EDGE(0.48 + ran(-0.02, 0.02), 0.22, 12)
      )
    );
    f.lay(
      (c) => {
        rr(c, x - 62, 536, 124, 30, 6);
        c.fill();
      },
      EDGE(0.6, 0.18, 10)
    );
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(x, 498, 40, 0, 7);
        c.fill();
      },
      { h: 0.6, w: 40, mode: "over", base: 0.4, art: true, ink: "edge" }
    );
  }
  // the gate, wrought round a semicolon
  const top = (x) => 560 + 0.0016 * (x - 520) * (x - 520) - 34;
  f.lay(
    (c) => {
      for (let x = 360; x <= 680; x += 32)
        if (Math.abs(x - 520) > 100)
          stroke(c, 10, [
            [x, top(x)],
            [x, 1012],
          ]);
      c.lineWidth = 14;
      c.beginPath();
      for (let x = 340; x <= 700; x += 6) c.lineTo(x, top(x));
      c.stroke();
      stroke(c, 14, [
        [340, 1012],
        [700, 1012],
      ]);
      stroke(c, 14, [
        [340, top(340)],
        [340, 1034],
      ]);
      stroke(c, 14, [
        [700, top(700)],
        [700, 1034],
      ]);
      for (const x of [360, 392, 648, 680]) {
        c.beginPath();
        c.moveTo(x - 10, top(x));
        c.quadraticCurveTo(x, top(x) - 22, x, top(x) - 44);
        c.quadraticCurveTo(x, top(x) - 22, x + 10, top(x));
        c.fill();
      }
    },
    { h: 0.34, w: 6, mode: "over", base: 0.4, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 13;
      c.beginPath();
      c.ellipse(520, 778, 128, 192, 0, 0, 7);
      c.stroke();
    },
    { h: 0.34, w: 6.5, mode: "over", base: 0.44, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(520, 700, 50, 0, 7);
      c.fill();
      c.beginPath();
      c.arc(520, 846, 50, 0, 7);
      c.fill();
      c.beginPath();
      c.moveTo(568, 832);
      c.bezierCurveTo(586, 896, 552, 938, 486, 954);
      c.bezierCurveTo(520, 932, 532, 906, 520, 880);
      c.closePath();
      c.fill();
    },
    { h: 0.5, w: 34, mode: "over", base: 0.42, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      inField(c);
      for (let i = 0; i < 120; i++) {
        const x = ran(84, 956),
          y = ran(1040, 1090);
        stroke(c, 4, [
          [x, y],
          [x + ran(-7, 7), y - ran(16, 40)],
        ]);
      }
    },
    { h: 0.14, w: 2.4, art: true, ink: "fill" }
  );
}

/* ---- Subject-verb agreement: two wheels that only turn when their teeth match ---- */
function gears(f) {
  const m = 24,
    g1 = { x: 372, y: 706, n: 21, p: 0 },
    dir = -49 * RAD,
    g2 = { n: 14 };
  g1.r = (g1.n * m) / 2;
  g2.r = (g2.n * m) / 2;
  const D = g1.r + g2.r;
  g2.x = g1.x + D * Math.cos(dir);
  g2.y = g1.y + D * Math.sin(dir);
  g1.p = dir;
  g2.p = dir + Math.PI + Math.PI / g2.n; // a tooth of one faces a gap of the other
  const wheel = (c, g) => {
    const ra = g.r + m * 0.92,
      rd = g.r - m * 1.12,
      P = PI2 / g.n;
    c.beginPath();
    for (let i = 0; i < g.n; i++) {
      const q = g.p + i * P,
        pt = (r, a) => c.lineTo(g.x + r * Math.cos(a), g.y + r * Math.sin(a));
      pt(rd, q - P * 0.34);
      pt(g.r - m * 0.4, q - P * 0.285);
      pt(g.r, q - P * 0.245);
      pt(g.r + m * 0.5, q - P * 0.19);
      pt(ra, q - P * 0.12);
      pt(ra, q + P * 0.12);
      pt(g.r + m * 0.5, q + P * 0.19);
      pt(g.r, q + P * 0.245);
      pt(g.r - m * 0.4, q + P * 0.285);
      pt(rd, q + P * 0.34);
    }
    c.closePath();
  };
  // small ones behind, half hidden
  for (const g of [
    { x: 800, y: 868, n: 16, r: 150, p: 0.1 },
    { x: 236, y: 320, n: 14, r: 132, p: 0 },
  ]) {
    f.lay(
      (c) => {
        inField(c);
        const z = m;
        wheel(c, g);
        c.moveTo(g.x + g.r * 0.62, g.y);
        c.arc(g.x, g.y, g.r * 0.62, 0, PI2, true);
        c.closePath();
        c.fill("evenodd");
        return z;
      },
      { h: 0.1, w: 7, mode: "over", base: 0.02, art: true, ink: "edge", inkW: 1.8 }
    );
    f.lay(
      (c) => {
        inField(c);
        c.lineWidth = 22;
        for (let i = 0; i < 4; i++)
          stroke(c, 22, [
            [g.x, g.y],
            [
              g.x + g.r * 0.66 * Math.cos(i * 1.571 + 0.4),
              g.y + g.r * 0.66 * Math.sin(i * 1.571 + 0.4),
            ],
          ]);
      },
      { h: 0.08, w: 9, mode: "over", base: 0.02, art: true }
    );
  }
  for (const [g, word, s, base] of [
    [g1, "she", 104, 0.26],
    [g2, "runs", 78, 0.3],
  ]) {
    const hub = g.r * 0.56,
      rim = g.r * 0.8;
    f.lay(
      (c) => {
        inField(c);
        wheel(c, g);
        c.moveTo(g.x + rim, g.y);
        c.arc(g.x, g.y, rim, 0, PI2, true);
        c.closePath();
        c.fill("evenodd");
      },
      { h: 0.3, w: 10, mode: "over", base, art: true, ink: "fill" }
    );
    f.lay(
      (c) => {
        c.lineWidth = 5;
        c.beginPath();
        c.arc(g.x, g.y, (rim + g.r - m * 1.12) / 2, 0, 7);
        c.stroke();
      },
      { h: 0.08, w: 2.5, mode: "cut", eng: true }
    );
    f.lay(
      (c) => {
        for (let i = 0; i < 6; i++) {
          const q = g.p + (i * PI2) / 6;
          c.save();
          c.translate(g.x, g.y);
          c.rotate(q);
          c.beginPath();
          c.moveTo(hub - 8, -20);
          c.quadraticCurveTo((hub + rim) / 2, -9, rim + 6, -18);
          c.lineTo(rim + 6, 18);
          c.quadraticCurveTo((hub + rim) / 2, 9, hub - 8, 20);
          c.fill();
          c.restore();
        }
      },
      { h: 0.2, w: 10, mode: "over", base, art: true, ink: "edge" }
    );
    f.lay(
      (c) => {
        c.beginPath();
        c.arc(g.x, g.y, hub, 0, 7);
        c.fill();
      },
      { h: 0.26, w: 16, mode: "over", base, art: true, ink: "edge" }
    );
    f.lay(
      (c) => {
        c.lineWidth = 4.5;
        c.beginPath();
        c.arc(g.x, g.y, hub - 17, 0, 7);
        c.stroke();
      },
      { h: 0.08, w: 2.3, mode: "cut", eng: true }
    );
    f.lay(
      (c) => {
        c.font = `italic 400 ${s}px Stix`;
        c.lineWidth = 2;
        c.textAlign = "center";
        c.fillText(word, g.x - 2, g.y + s * 0.24);
        c.strokeText(word, g.x - 2, g.y + s * 0.24);
      },
      { h: 0.34, w: 5.5, art: true, ink: "fill" }
    );
  }
}
Object.assign(SKILLS, {
  slope: { name: "Slope and rate of change", domain: "Algebra", art: slope, c: [798, 916] },
  percent: {
    name: "Percentages",
    domain: "Problem-Solving and Data Analysis",
    art: percent,
    c: [520, 588],
  },
  volume: {
    name: "Volume and surface area",
    domain: "Geometry and Trigonometry",
    art: volume,
    c: [470, 520],
  },
  trig: {
    name: "Right triangle trigonometry",
    domain: "Geometry and Trigonometry",
    art: lighthouse,
    c: [742, 270],
  },
  expo: { name: "Exponential functions", domain: "Advanced Math", art: doubling, c: [442, 1010] },
  words: { name: "Meaning of a word", domain: "Craft and Structure", art: lens, c: [498, 486] },
  infer: {
    name: "Completing an argument",
    domain: "Information and Ideas",
    art: keystone,
    c: [520, 744],
  },
  struct: { name: "Text structure", domain: "Craft and Structure", art: nautilus, c: [408, 512] },
  bounds: {
    name: "Boundaries: sentences",
    domain: "Standard English Conventions",
    art: gate,
    c: [520, 778],
  },
  agree: {
    name: "Subject-verb agreement",
    domain: "Standard English Conventions",
    art: gears,
    c: [372, 706],
  },
});
