// The cards of the skills that came on December 25, 2026, when 72 became 79. Drawn from their own numbers, like the rest.
/** a laid rope: a round line with its strands wound across it */
function mo_rope(f, ps, w, base, o = {}) {
  f.lay((c) => (o.clip?.(c), stroke(c, w, ps)), {
    h: 0.3,
    w: w / 2,
    mode: "over",
    base,
    art: true,
    ink: "edge",
    inkW: 3,
    ...o.lay,
  });
  f.lay(
    (c) => {
      o.clip?.(c);
      let l = 0;
      for (let i = 1; i < ps.length; i++) {
        const [a, b] = [ps[i - 1], ps[i]],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]),
          q = Math.atan2(b[1] - a[1], b[0] - a[0]);
        for (l += d; l > w * 0.72; l -= w * 0.72) {
          const u = (d - l + w * 0.72) / d,
            x = a[0] + (b[0] - a[0]) * u,
            y = a[1] + (b[1] - a[1]) * u,
            r = w * 0.46;
          c.lineWidth = w * 0.16;
          c.beginPath();
          c.moveTo(x + r * Math.cos(q - 2.2), y + r * Math.sin(q - 2.2));
          c.quadraticCurveTo(x, y, x + r * Math.cos(q + 0.94), y + r * Math.sin(q + 0.94));
          c.stroke();
        }
      }
    },
    { h: 0.1, w: w * 0.08, mode: "cut" }
  );
}
/** a comma as the page prints it: a round head and a tail that turns under it. x, y: the middle of its head */
const mo_comma = (x, y, r) => (c) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arc(x, y, r, 0, 1.15 * Math.PI, true);
  c.bezierCurveTo(x - r, y + r * 0.8, x - r * 0.2, y + r * 1.15, x + r * 0.3, y + r * 0.84);
  c.bezierCurveTo(x + r * 0.36, y + r * 1.6, x - r * 0.1, y + r * 2.1, x - r * 0.72, y + r * 2.5);
  c.bezierCurveTo(x + r * 0.5, y + r * 2.4, x + r * 1.24, y + r * 1.3, x + r, y);
  c.closePath();
  c.fill();
};
const mo_line = (n, at) => range(n + 1).map((i) => at(i / n));

/* ---- Transition placement: the ferry "however" is tied to one of its two banks, and a comma holds it there ---- */
function mo_ferry(f) {
  hills(f, [
    [
      [
        [60, 470],
        [150, 400],
        [240, 336],
        [330, 402],
        [430, 440],
        [540, 392],
        [650, 318],
        [742, 384],
        [850, 420],
        [980, 366],
      ],
      0,
      [
        [
          [240, 336],
          [232, 390],
          [262, 446],
        ],
        [
          [650, 318],
          [640, 384],
          [676, 440],
        ],
        [
          [150, 400],
          [146, 442],
        ],
        [
          [742, 384],
          [736, 430],
        ],
      ],
    ],
    [
      [
        [60, 540],
        [220, 508],
        [420, 530],
        [620, 506],
        [820, 534],
        [980, 512],
      ],
      0.06,
      null,
    ],
  ]);
  for (const [x, h] of [
    [300, 84],
    [344, 64],
    [708, 78],
    [752, 60],
  ])
    pine(f, x, 556, h, 0.12);
  waves(f, 560, 1086, 12, 0.08);
  // the two banks: rock at the water, grass on top, a plank landing on posts
  for (const s of [-1, 1]) {
    const X = (x) => (s < 0 ? x : 1040 - x);
    f.lay(
      (c) => {
        inField(c);
        poly(
          c,
          [
            [40, 520],
            [104, 512],
            [150, 536],
            [186, 590],
            [196, 660],
            [224, 740],
            [214, 830],
            [246, 930],
            [222, 1020],
            [250, 1130],
            [40, 1130],
          ].map(([x, y]) => [X(x), y])
        );
        c.fill();
      },
      { h: 0.26, w: 40, shape: "bevel", mode: "over", base: 0.16, art: true, ink: "edge" }
    );
    f.lay(
      (c) => {
        inField(c);
        for (const q of [
          [
            [120, 600],
            [150, 660],
            [136, 720],
          ],
          [
            [96, 690],
            [126, 770],
            [108, 850],
          ],
          [
            [186, 760],
            [166, 830],
            [190, 900],
          ],
          [
            [130, 900],
            [160, 970],
            [140, 1060],
          ],
          [
            [206, 960],
            [190, 1020],
          ],
        ])
          stroke(
            c,
            4.5,
            q.map(([x, y]) => [X(x), y])
          );
      },
      { h: 0.09, w: 2.4, mode: "cut" }
    );
    for (const [x, h] of [
      [112, 176],
      [162, 124],
    ])
      pine(f, X(x), 548, h, 0.34);
  }
  for (const s of [-1, 1]) {
    const X = (x) => (s < 0 ? x : 1040 - x);
    const box4 = (x0, x1, y, h) => (c) => {
      inField(c);
      rr(c, Math.min(X(x0), X(x1)), y, Math.abs(x1 - x0), h, 5);
      c.fill();
    };
    for (const x of [150, 212]) f.lay(box4(x, x + 24, 742, 190), EDGE(0.3, 0.2, 13)); // the posts it stands on
    f.lay(box4(70, 250, 712, 40), EDGE(0.46, 0.18, 9));
    f.lay(
      (c) => {
        inField(c);
        for (let x = 96; x < 246; x += 29)
          stroke(c, 3.4, [
            [X(x), 716],
            [X(x), 748],
          ]);
      },
      { h: 0.09, w: 2, mode: "cut" }
    );
  }
  // the bank it is not tied to: a post with nothing on it
  f.lay(
    (c) => {
      rr(c, 834, 604, 46, 112, 8);
      c.fill();
    },
    EDGE(0.4, 0.24, 20)
  );
  f.lay(
    (c) => {
      rr(c, 822, 590, 70, 26, 10);
      c.fill();
    },
    EDGE(0.56, 0.18, 11)
  );
  // the ferry, on its own bow wave
  const T = (d) => (c) => {
      c.save();
      c.translate(503, 160);
      c.scale(0.81, 0.81);
      d(c);
      c.restore();
    },
    E = (base, h, w) => EDGE(base, h, w, { inkW: 3 }),
    box4 = (x, y, w, h, r = 6) =>
      T((c) => {
        rr(c, x, y, w, h, r);
        c.fill();
      });
  f.lay(
    T((c) => {
      stroke(c, 7, [
        [96, 470],
        [96, 352],
      ]);
      stroke(c, 4, [
        [96, 366],
        [-150, 556],
      ]);
      stroke(c, 4, [
        [96, 366],
        [190, 560],
      ]);
    }),
    { h: 0.2, w: 3.5, mode: "over", base: 0.3, art: true, ink: "fill" }
  );
  f.lay(
    T((c) => {
      c.beginPath();
      c.moveTo(100, 356);
      c.quadraticCurveTo(128, 340, 150, 358);
      c.quadraticCurveTo(166, 372, 186, 362);
      c.lineTo(182, 402);
      c.quadraticCurveTo(162, 412, 146, 398);
      c.quadraticCurveTo(126, 384, 100, 396);
      c.fill();
    }),
    E(0.34, 0.2, 14)
  );
  // funnel, with its smoke
  f.lay(
    T((c) => {
      for (const [x, y, r] of [
        [-76, 420, 17],
        [-104, 396, 23],
        [-142, 376, 28],
        [-190, 366, 24],
        [-228, 372, 15],
      ]) {
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }
    }),
    E(0.16, 0.2, 22)
  );
  f.lay(
    T((c) => {
      poly(c, [
        [-92, 566],
        [-84, 440],
        [-34, 440],
        [-26, 566],
      ]);
      c.fill();
    }),
    E(0.34, 0.3, 28)
  );
  f.lay(box4(-90, 470, 62, 26, 2), { h: 0.08, w: 5, art: true, ink: "edge", eng: true });
  f.lay(box4(-92, 430, 66, 18, 7), E(0.6, 0.14, 8));
  // wheelhouse
  f.lay(box4(18, 482, 132, 86, 10), E(0.36, 0.28, 16));
  f.lay(box4(4, 466, 160, 24, 10), E(0.62, 0.16, 10));
  f.lay(
    T((c) => {
      for (const x of [32, 72, 112]) {
        rr(c, x, 502, 28, 32, 5);
        c.fill();
      }
    }),
    { h: 0.14, w: 5, mode: "cut", eng: true, ink: "fill" }
  );
  // the cabin and its windows, under a deck with a rail
  f.lay(box4(-186, 586, 372, 92, 8), E(0.34, 0.3, 14));
  f.lay(box4(-206, 566, 412, 24, 10), E(0.62, 0.16, 9));
  f.lay(
    T((c) => {
      for (let i = 0; i < 7; i++) {
        const x = -168 + i * 49.4;
        c.beginPath();
        c.moveTo(x, 652);
        c.lineTo(x, 620);
        c.arc(x + 17, 620, 17, Math.PI, 0);
        c.lineTo(x + 34, 652);
        c.closePath();
        c.fill();
      }
    }),
    { h: 0.15, w: 6, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(
    T((c) => {
      for (const [a, b] of [
        [-206, -104],
        [166, 206],
      ]) {
        stroke(c, 5, [
          [a, 528],
          [b, 528],
        ]);
        for (let x = a; x <= b; x += 20.4)
          stroke(c, 3.6, [
            [x, 566],
            [x, 528],
          ]);
      }
    }),
    { h: 0.18, w: 2.5, mode: "over", base: 0.42, art: true, ink: "fill" }
  );
  // the hull, the same at both ends, as a ferry is
  const hull = (c) => {
    c.beginPath();
    c.moveTo(-274, 668);
    c.quadraticCurveTo(0, 700, 274, 668);
    c.quadraticCurveTo(262, 770, 214, 846);
    c.lineTo(-214, 846);
    c.quadraticCurveTo(-262, 770, -274, 668);
    c.closePath();
  };
  f.lay(
    T((c) => {
      hull(c);
      c.fill();
    }),
    E(0.44, 0.4, 46)
  );
  f.lay(
    T((c) => {
      c.lineWidth = 13;
      c.beginPath();
      c.moveTo(-272, 678);
      c.quadraticCurveTo(0, 710, 272, 678);
      c.stroke();
    }),
    { h: 0.14, w: 6, art: true, ink: "edge" }
  );
  f.lay(
    T((c) => {
      hull(c);
      c.clip();
      for (const y of [826, 838]) {
        stroke(c, 3.4, [
          [-250, y],
          [250, y],
        ]);
      }
    }),
    { h: 0.08, w: 2, mode: "cut" }
  );
  f.lay(
    T((c) => {
      c.font = "680 106px Hanken";
      c.textAlign = "center";
      c.fillText("however", 0, 800);
    }),
    { h: 0.3, w: 6, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      seed = 11;
      for (const [y, w, n] of [
        [850, 9, 9],
        [872, 7, 8],
      ])
        for (let i = 0; i < n; i++) {
          const x = 296 + (i * 430) / n + ran(-12, 12),
            L = 430 / n;
          c.lineWidth = w;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + L * 0.4, y - 16, x + L * 0.82, y + 3);
          c.stroke();
        }
    },
    { h: 0.24, w: 4.5, mode: "over", base: 0.3, art: true, ink: "fill" }
  );
  // open water in front, in rows that widen as they come nearer
  f.lay(
    (c) => {
      seed = 41;
      for (let k = 0; k < 7; k++) {
        const y = 908 + k * (20 + k * 1.6),
          n = 7 - (k >> 1),
          L = 560 / n;
        c.lineWidth = 5 + k * 0.7;
        for (let i = 0; i < n; i++) {
          const x = 246 + i * L + (k % 2 ? L * 0.4 : 0) + ran(-10, 10);
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + L * 0.3, y - 13 - k, x + L * 0.62, y + 2);
          c.stroke();
        }
      }
    },
    { h: 0.16, w: 4, art: true, ink: "fill" }
  );
  // tied up: the post, the rope, and the comma it ends in
  f.lay(
    (c) => {
      rr(c, 152, 590, 48, 126, 8);
      c.fill();
    },
    EDGE(0.4, 0.24, 20)
  );
  mo_rope(
    f,
    mo_line(60, (u) => [196 + 112 * u, 622 + 84 * u + 200 * u * (1 - u)]),
    18,
    0.9
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.arc(308, 706, 14, 0, 7);
      c.fill();
    },
    EDGE(1, 0.18, 13)
  );
  f.lay(mo_comma(176, 612, 52), {
    h: 0.46,
    w: 30,
    mode: "over",
    base: 0.66,
    art: true,
    ink: "fill",
  });
}

/* ---- Interpreting linear models: a candle that starts 12 tall and burns 2 each hour, two hours on ---- */
function mo_candle(f) {
  const u = 50,
    Y0 = 884,
    X = 372,
    R = 92,
    y = (v) => Y0 - v * u,
    top = y(8);
  // light, in rings round the flame
  f.lay(
    (c) => {
      inField(c);
      for (let k = 0; k < 9; k++) {
        c.lineWidth = 5 - k * 0.35;
        c.setLineDash([26 + k * 9, 17 + k * 4]);
        c.lineDashOffset = k * 23;
        c.beginPath();
        c.arc(X, top - 88, 126 + k * 44, 0, 7);
        c.stroke();
      }
    },
    { h: 0.05, w: 2.4, mode: "cut", eng: true }
  );
  // the table
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, 906, 920, 230);
      c.fill();
    },
    { h: 0.1, w: 12, mode: "over", base: 0.04, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      inField(c);
      seed = 31;
      for (let k = 0; k < 13; k++) {
        const Y = 924 + k * 13.5,
          a = ran(60, 420),
          L = ran(180, 520);
        c.lineWidth = 3;
        c.beginPath();
        for (let i = 0; i <= 20; i++)
          c.lineTo(a + (L * i) / 20, Y + 3 * Math.sin(i * 0.5 + k * 1.7));
        c.stroke();
      }
    },
    { h: 0.05, w: 2, mode: "cut" }
  );
  // the holder: a ring to carry it by, a dish, a cup
  f.lay(
    (c) => {
      c.lineWidth = 24;
      c.beginPath();
      c.ellipse(150, 880, 50, 44, 0, 0, 7);
      c.stroke();
    },
    EDGE(0.2, 0.26, 12)
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(166, 872);
      c.quadraticCurveTo(372, 902, 578, 872);
      c.quadraticCurveTo(560, 936, 470, 950);
      c.lineTo(274, 950);
      c.quadraticCurveTo(184, 936, 166, 872);
      c.fill();
    },
    EDGE(0.26, 0.34, 34)
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.ellipse(X, 874, 206, 21, 0, 0, 7);
      c.fill();
    },
    EDGE(0.5, 0.12, 8)
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.ellipse(X, 874, 184, 14, 0, 0, 7);
      c.fill();
    },
    { h: 0.1, w: 10, mode: "cut" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 4;
      for (const q of [0.24, 0.5]) {
        c.beginPath();
        c.moveTo(188 + 50 * q, 896 + 40 * q);
        c.quadraticCurveTo(372, 924 + 40 * q, 556 - 50 * q, 896 + 40 * q);
        c.stroke();
      }
    },
    { h: 0.08, w: 2.2, mode: "cut", eng: true }
  );
  // what has burned: the candle as it stood, 12 tall
  f.lay(
    (c) => {
      c.setLineDash([22, 15]);
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(X - R, top - 14);
      c.lineTo(X - R, y(12) + 12);
      c.quadraticCurveTo(X - R, y(12), X - R + 12, y(12));
      c.lineTo(X + R - 12, y(12));
      c.quadraticCurveTo(X + R, y(12), X + R, y(12) + 12);
      c.lineTo(X + R, top - 14);
      c.stroke();
    },
    { h: 0.2, w: 3.5, art: true, ink: "fill" }
  );
  // what is left: 8
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(X - R, Y0 - 8);
      c.lineTo(X - R, top + 4);
      c.quadraticCurveTo(X - R + 4, top - 8, X - R + 18, top - 4);
      c.quadraticCurveTo(X, top + 20, X + R - 18, top - 4);
      c.quadraticCurveTo(X + R - 4, top - 8, X + R, top + 4);
      c.lineTo(X + R, Y0 - 8);
      c.quadraticCurveTo(X, Y0 + 12, X - R, Y0 - 8);
      c.fill();
    },
    EDGE(0.4, 0.56, 84, { inkW: 4 })
  );
  // wax that ran: each drop with its own length
  for (const [x, w, l] of [
    [X - 80, 25, 196],
    [X - 46, 20, 104],
    [X - 16, 17, 58],
    [X + 30, 21, 142],
    [X + 72, 27, 268],
  ])
    f.lay(
      (c) => {
        c.beginPath();
        c.moveTo(x - w * 0.9, top + 2);
        c.quadraticCurveTo(x - w * 0.42, top + 40, x - w * 0.42, top + l - w);
        c.arc(x, top + l - w * 0.5, w * 0.62, Math.PI * 0.86, Math.PI * 0.14, true);
        c.quadraticCurveTo(x + w * 0.42, top + 40, x + w * 0.9, top + 2);
        c.closePath();
        c.fill();
      },
      EDGE(0.76, 0.24, 15, { inkW: 2.6 })
    );
  f.lay(
    (c) => {
      c.beginPath();
      c.ellipse(X, top + 1, R - 16, 13, 0, 0, 7);
      c.fill();
    },
    { h: 0.14, w: 9, mode: "cut", ink: "edge" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(X, top + 4);
      c.quadraticCurveTo(X - 3, top - 24, X + 7, top - 42);
      c.lineWidth = 10;
      c.stroke();
    },
    { h: 0.24, w: 5, mode: "over", base: 0.5, art: true, ink: "fill" }
  );
  // the flame
  const flame = (k, d) => (c) => {
    const w = 54 * k,
      h = 178 * k,
      b = top - 14 - d;
    c.beginPath();
    c.moveTo(X + 6 * k, b - h);
    c.bezierCurveTo(X + 10 * k, b - h * 0.72, X + w * 1.06, b - h * 0.5, X + w, b - h * 0.24);
    c.bezierCurveTo(X + w * 0.9, b + 2, X + w * 0.3, b + 6, X, b + 6);
    c.bezierCurveTo(X - w * 0.3, b + 6, X - w * 0.94, b, X - w, b - h * 0.26);
    c.bezierCurveTo(X - w * 1.04, b - h * 0.54, X - w * 0.2, b - h * 0.7, X + 6 * k, b - h);
    c.closePath();
    c.fill();
  };
  f.lay(flame(1, 0), EDGE(0.5, 0.36, 40, { inkW: 5 }));
  f.lay(flame(0.56, 10), { h: 0.16, w: 16, art: true, ink: "fill" });
  // the scale: a mark for each unit, longer and numbered at each hour's end
  f.lay(
    (c) => {
      stroke(c, 9, [
        [566, y(12)],
        [566, y(0) - 22],
      ]);
      for (let v = 1; v <= 12; v++)
        stroke(c, v % 2 ? 5 : 8, [
          [566, y(v)],
          [566 + (v % 2 ? 24 : 44), y(v)],
        ]);
    },
    { h: 0.32, w: 4.5, mode: "over", base: 0.12, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      for (const v of [12, 10, 8]) {
        c.setLineDash([5, 14]);
        stroke(c, 5, [
          [X + R + 18, y(v)],
          [548, y(v)],
        ]);
      }
    },
    { h: 0.16, w: 2.5, art: true, ink: "fill" }
  );
  ma_label(f, "12", 674, y(12) + 31, 96);
  // each hour takes the same 2
  for (const v of [12, 10]) {
    const a = y(v) + 6,
      b = y(v - 2) - 6,
      x0 = v === 12 ? 740 : 630;
    f.lay(
      (c) => {
        c.lineWidth = 8;
        c.beginPath();
        c.moveTo(x0, a);
        c.bezierCurveTo(x0 + 62, a + 4, x0 + 62, b - 22, x0 + 14, b - 6);
        c.stroke();
        arrowAt(c, x0 + 8, b - 3, 2.75, 1.1);
      },
      { h: 0.3, w: 4, art: true, ink: "fill" }
    );
    ma_label(f, "−2", x0 + 114, (a + b) / 2 + 25, 82);
  }
  ma_label(f, "12 − 2h", 780, 800, 88);
}

/* ---- Number of solutions: quadratic. One cable, hung three times: it meets the water twice, once, not at all ---- */
function mo_cables(f) {
  const WY = 728,
    half = 122,
    sag = 246,
    mids = [246, 520, 794],
    low = [WY + 96, WY, WY - 96],
    at = (k, u) => [mids[k] + half * u, low[k] - sag * u * u];
  hills(f, [
    [
      [
        [60, 402],
        [140, 336],
        [214, 268],
        [300, 330],
        [390, 296],
        [480, 220],
        [580, 306],
        [690, 262],
        [780, 336],
        [880, 288],
        [980, 350],
      ],
      0,
      [
        [
          [214, 268],
          [204, 330],
          [236, 392],
        ],
        [
          [480, 220],
          [470, 296],
          [506, 360],
          [494, 410],
        ],
        [
          [690, 262],
          [682, 322],
          [706, 372],
        ],
        [
          [880, 288],
          [872, 344],
        ],
      ],
    ],
    [
      [
        [60, 520],
        [200, 494],
        [380, 514],
        [560, 488],
        [760, 516],
        [980, 496],
      ],
      0.05,
      null,
    ],
  ]);
  // the water: ripples run out from every place a cable meets it
  const root = Math.sqrt(96 / sag),
    meets = [at(0, -root), at(0, root), at(1, 0)],
    e = 0.26;
  ma_surf(
    f,
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, 584, 920, 550);
      c.fill();
    },
    (x, yy) => {
      let z = 0;
      for (const [a, b] of meets) {
        const d = Math.hypot(x - a, (yy - b) / e);
        z += Math.cos((2 * Math.PI * d) / 46) * Math.exp(-d / 74);
      }
      return (
        0.08 +
        0.075 * z * Math.min(1, Math.max(0, (yy - 590) / 40)) +
        0.012 * Math.sin(yy * 0.24 + 2 * Math.sin(x * 0.011))
      );
    }
  );
  f.lay(
    (c) => {
      inField(c);
      stroke(c, 5, [
        [60, 584],
        [980, 584],
      ]);
    },
    { h: 0.08, w: 2.5, art: true, ink: "fill" }
  );
  // four masts of the same height, each standing in its own ring of water
  const masts = [109, 383, 657, 931];
  f.lay(
    (c) => {
      inField(c);
      for (const x of masts)
        for (const r of [44, 66]) {
          c.lineWidth = 5;
          c.beginPath();
          c.ellipse(x, WY, r, r * e, 0, 0, 7);
          c.stroke();
        }
    },
    { h: 0.08, w: 2.5, art: true, ink: "fill" }
  );
  for (const x of masts) {
    f.lay(
      (c) => {
        inField(c);
        poly(c, [
          [x - 15, 236],
          [x + 15, 236],
          [x + 25, WY + 4],
          [x - 25, WY + 4],
        ]);
        c.fill();
      },
      EDGE(0.3, 0.36, 21)
    );
    f.lay(
      (c) => {
        inField(c);
        for (const [Y, w] of [
          [262, 42],
          [560, 52],
          [WY - 34, 60],
        ]) {
          rr(c, x - w / 2, Y, w, 15, 5);
          c.fill();
        }
      },
      EDGE(0.62, 0.14, 7)
    );
    f.lay(
      (c) => {
        inField(c);
        c.beginPath();
        c.arc(x, 222, 21, 0, 7);
        c.fill();
      },
      EDGE(0.4, 0.34, 20)
    );
    f.lay(
      (c) => {
        inField(c);
        for (const [a, b] of [
          [290, 420],
          [440, 540],
          [596, WY - 50],
        ])
          stroke(c, 3, [
            [x + 5, a],
            [x + 6, b],
          ]);
      },
      { h: 0.07, w: 2, mode: "cut" }
    );
  }
  // the water line
  f.lay(
    (c) => {
      inField(c);
      c.setLineDash([4, 15]);
      stroke(c, 7, [
        [90, WY],
        [950, WY],
      ]);
    },
    { h: 0.16, w: 3.4, art: true, ink: "fill" }
  );
  for (const k of [0, 1, 2]) {
    const ps = mo_line(120, (t) => at(k, 2 * t - 1)),
      dry = (c) => {
        c.beginPath();
        c.rect(0, 0, W, WY + 1);
        c.clip();
      },
      wet = (c) => {
        c.beginPath();
        c.rect(0, WY + 1, W, H);
        c.clip();
      };
    // the part under water is fainter
    if (k === 0)
      f.lay((c) => (wet(c), c.setLineDash([16, 13]), stroke(c, 10, ps)), {
        h: 0.12,
        w: 5,
        art: true,
        ink: "fill",
      });
    mo_rope(f, ps, 22, 0.52, { clip: k === 0 ? dry : undefined, lay: { ink: "fill" } });
    // the rings it hangs from
    for (const u of [-1, 1]) {
      const [x, Y] = at(k, u);
      f.lay(
        (c) => {
          c.lineWidth = 9;
          c.beginPath();
          c.arc(x, Y, 16, 0, 7);
          c.stroke();
        },
        { h: 0.24, w: 4.5, mode: "over", base: 0.66, art: true, ink: "fill" }
      );
    }
  }
  f.lay(
    (c) => {
      for (const [x, Y] of meets)
        for (const [r, w] of [
          [46, 6],
          [72, 4.5],
        ]) {
          c.lineWidth = w;
          c.beginPath();
          c.ellipse(x, Y, r, r * e, 0, 0, 7);
          c.stroke();
        }
    },
    { h: 0.1, w: 3, art: true, ink: "fill" }
  );
  f.lay(ma_dots(meets, 22), { ...ma_NODE, mode: "over", base: 0.72 });
  ["2", "1", "0"].forEach((t, k) => ma_label(f, t, mids[k], 990, 150));
}
Object.assign(SKILLS, {
  mo_ferry: { skill: "rw-transition-placement", art: mo_ferry, c: [503, 760], start: [176, 612] },
  mo_candle: { skill: "m-meaning-linear", art: mo_candle, c: [372, 396], start: [372, 396] },
  mo_cables: { skill: "m-how-many-quadratic", art: mo_cables, c: [520, 728], start: [109, 728] },
});
