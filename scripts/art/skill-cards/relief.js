// The face of a card as a height map: every part is drawn as a shape, its distance to its own edge gives it a
// real profile (rounded, bevelled, flat), and the parts are laid over one another.
const W = 1040,
  H = 1456,
  FX0 = 82,
  FY0 = 82,
  FX1 = 958,
  FY1 = 1092;
const cv = document.createElement("canvas");
cv.width = W;
cv.height = H;
const cx = cv.getContext("2d", { willReadFrequently: true });
function edt(f, w, h) {
  // squared distance to the nearest zero
  const n = Math.max(w, h),
    d = new Float64Array(n),
    v = new Int32Array(n),
    z = new Float64Array(n + 1),
    g = new Float64Array(n);
  const one = (len) => {
    let k = 0;
    v[0] = 0;
    z[0] = -1e20;
    z[1] = 1e20;
    for (let q = 1; q < len; q++) {
      let s;
      do {
        const r = v[k];
        s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r);
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      d[q] = (q - r) * (q - r) + g[r];
    }
  };
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) g[y] = f[y * w + x];
    one(h);
    for (let y = 0; y < h; y++) f[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    const o = y * w;
    for (let x = 0; x < w; x++) g[x] = f[o + x];
    one(w);
    for (let x = 0; x < w; x++) f[o + x] = d[x];
  }
  return f;
}
function box(a, r) {
  // a quick blur, three passes of a box
  const t = new Float32Array(a.length);
  for (let p = 0; p < 3; p++) {
    for (let y = 0; y < H; y++) {
      let s = 0;
      const o = y * W;
      for (let x = -r; x <= r; x++) s += a[o + Math.max(0, x)];
      for (let x = 0; x < W; x++) {
        t[o + x] = s / (2 * r + 1);
        s += a[o + Math.min(W - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += t[Math.max(0, y) * W + x];
      for (let y = 0; y < H; y++) {
        a[y * W + x] = s / (2 * r + 1);
        s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x];
      }
    }
  }
  return a;
}
class Face {
  constructor() {
    const n = W * H;
    this.h = new Float32Array(n);
    this.ink = new Float32Array(n);
    this.art = new Float32Array(n);
    this.eng = new Float32Array(n);
    this.text = new Float32Array(n);
  }
  /** draw: the shape. h: how high. w: how far in from its edge it reaches that height. mode: over (sits on what is under), add, cut. */
  lay(
    draw,
    {
      h = 0.2,
      w = 10,
      shape = "round",
      mode = "add",
      base = null,
      ink = null,
      art = false,
      eng = false,
      text = false,
      clip = null,
      inkW = 2.6,
    } = {}
  ) {
    cx.save();
    cx.clearRect(0, 0, W, H);
    cx.fillStyle = cx.strokeStyle = "#fff";
    cx.lineCap = "round";
    cx.lineJoin = "round";
    if (clip) clip(cx);
    draw(cx);
    cx.restore();
    const px = cx.getImageData(0, 0, W, H).data;
    let x0 = W,
      x1 = -1,
      y0 = H,
      y1 = -1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (px[(y * W + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 < 0) return this;
    const m = 6;
    x0 = Math.max(0, x0 - m);
    y0 = Math.max(0, y0 - m);
    x1 = Math.min(W - 1, x1 + m);
    y1 = Math.min(H - 1, y1 + m);
    const w2 = x1 - x0 + 1,
      h2 = y1 - y0 + 1,
      din = new Float64Array(w2 * h2),
      dout = ink === "edge" ? new Float64Array(w2 * h2) : null;
    for (let y = 0; y < h2; y++)
      for (let x = 0; x < w2; x++) {
        const a = px[((y + y0) * W + x + x0) * 4 + 3];
        din[y * w2 + x] = a > 127 ? 1e12 : 0;
        if (dout) dout[y * w2 + x] = a > 127 ? 0 : 1e12;
      }
    edt(din, w2, h2);
    if (dout) edt(dout, w2, h2);
    for (let y = 0; y < h2; y++)
      for (let x = 0; x < w2; x++) {
        const i = (y + y0) * W + x + x0,
          a = px[i * 4 + 3] / 255,
          d = Math.sqrt(din[y * w2 + x]);
        if (dout) {
          const e = d > 0 ? d - 0.5 : Math.sqrt(dout[y * w2 + x]) - 0.5;
          this.ink[i] = Math.max(this.ink[i], Math.min(1, Math.max(0, inkW - e)));
        }
        if (a <= 0) continue;
        const u = Math.min(1, Math.max(0, d / w));
        const p =
          (shape === "round"
            ? Math.sqrt(1 - (1 - u) * (1 - u))
            : shape === "bevel"
              ? u
              : u * u * (3 - 2 * u)) * Math.min(1, a * 1.2);
        if (mode === "over") {
          const b = base ?? 0;
          const v = b + h * p;
          if (a > 0.5) this.h[i] = Math.max(v, base === null ? this.h[i] : v);
          if (a > 0.5) {
            if (ink !== "edge") this.ink[i] *= 1 - a;
            else if (d > inkW) this.ink[i] = 0;
          }
        } else if (mode === "cut") this.h[i] -= h * p;
        else this.h[i] += h * p;
        if (ink === "fill") this.ink[i] = Math.max(this.ink[i], a);
        if (art) this.art[i] = Math.max(this.art[i], a);
        if (eng) this.eng[i] = Math.max(this.eng[i], a * p);
        if (text) this.text[i] = Math.max(this.text[i], a);
      }
    return this;
  }
}
const rr = (c, x, y, w, h, r) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
};
const inField = (c) => {
  rr(c, FX0, FY0, FX1 - FX0, FY1 - FY0, 26);
  c.clip();
};
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ran = (a, b) => a + (b - a) * rnd();

/* ---------------- the frame, richer with each rank ---------------- */
function frame(f, rank) {
  f.lay(
    (c) => {
      c.beginPath();
      c.rect(-20, -20, W + 40, H + 40);
      c.roundRect(FX0, FY0, FX1 - FX0, FY1 - FY0, 26);
      c.fill("evenodd");
    },
    { h: 0.42, w: 13 }
  ); // the window is sunk
  const path = (c, o, r) => rr(c, o, o, W - 2 * o, H - 2 * o, r);
  f.lay(
    (c) => {
      c.lineWidth = 5;
      path(c, 27, 40);
      c.stroke();
    },
    { h: 0.1, w: 3, mode: "cut", eng: rank >= 3 }
  );
  const steps = (o, r, gap) => {
    const L = [];
    const w = W - 2 * o,
      h = H - 2 * o,
      seg = [
        [o + r, o, 1, 0, w - 2 * r],
        [W - o, o + r, 0, 1, h - 2 * r],
        [W - o - r, H - o, -1, 0, w - 2 * r],
        [o, H - o - r, 0, -1, h - 2 * r],
      ],
      ce = [
        [W - o - r, o + r, -90],
        [W - o - r, H - o - r, 0],
        [o + r, H - o - r, 90],
        [o + r, o + r, 180],
      ];
    seg.forEach((s, k) => {
      const n = Math.round(s[4] / gap);
      for (let i = 0; i < n; i++)
        L.push([
          s[0] + (s[2] * s[4] * i) / n,
          s[1] + (s[3] * s[4] * i) / n,
          Math.atan2(s[3], s[2]),
        ]);
      const m = Math.max(2, Math.round((r * Math.PI) / 2 / gap));
      for (let i = 0; i < m; i++) {
        const a = ((ce[k][2] + (90 * i) / m) * Math.PI) / 180;
        L.push([ce[k][0] + r * Math.cos(a), ce[k][1] + r * Math.sin(a), a + Math.PI / 2]);
      }
    });
    return L;
  };
  if (rank === 2)
    f.lay(
      (c) => {
        for (const [x, y] of steps(54, 30, 19)) {
          c.beginPath();
          c.arc(x, y, 7, 0, 7);
          c.fill();
        }
      },
      { h: 0.2, w: 7 }
    );
  if (rank === 3) {
    // a band of laurel, leaf over leaf
    for (const side of [1, -1])
      f.lay(
        (c) => {
          for (const [x, y, a] of steps(54, 30, 31)) {
            c.save();
            c.translate(x, y);
            c.rotate(a + side * 0.42);
            c.beginPath();
            c.moveTo(-3, 0);
            c.quadraticCurveTo(12, side * 13, 30, side * 3);
            c.quadraticCurveTo(14, side * -3, -3, 0);
            c.fill();
            c.restore();
          }
        },
        { h: 0.22, w: 6 }
      );
    f.lay(
      (c) => {
        c.lineWidth = 3;
        path(c, 54, 30);
        c.stroke();
      },
      { h: 0.12, w: 2, mode: "cut" }
    );
    f.lay(
      (c) => {
        c.lineWidth = 4;
        path(c, 74, 22);
        c.stroke();
      },
      { h: 0.1, w: 2.5, mode: "cut", eng: true }
    );
  }
  if (rank === 4) {
    // two ribbons plaited round a line of beads
    const L = steps(54, 30, 4);
    for (const s of [0, 1])
      f.lay(
        (c) => {
          c.lineWidth = 6.5;
          c.beginPath();
          L.forEach(([x, y, a], i) => {
            const o =
                12 *
                Math.sin((i * 2 * Math.PI * Math.round(L.length / 15)) / L.length + s * Math.PI),
              X = x - Math.sin(a) * o,
              Y = y + Math.cos(a) * o;
            i ? c.lineTo(X, Y) : c.moveTo(X, Y);
          });
          c.closePath();
          c.stroke();
        },
        { h: 0.18, w: 3.4 }
      );
    f.lay(
      (c) => {
        const m = Math.round(L.length / 15) * 2;
        for (let i = 0; i < m; i++) {
          const [x, y] = L[Math.round(((i + 0.5) * L.length) / m) % L.length];
          c.beginPath();
          c.arc(x, y, 4.6, 0, 7);
          c.fill();
        }
      },
      { h: 0.2, w: 4.6 }
    );
  }
}
function plate(f, name, domain) {
  f.lay(
    (c) => {
      rr(c, 82, 1124, 876, 250, 26);
      c.fill();
    },
    { h: 0.12, w: 9, mode: "cut" }
  );
  const wide = (t, z) => {
    cx.font = `680 ${z}px Hanken`;
    return cx.measureText(t).width;
  };
  let s = Math.min(104, (104 * 790) / wide(name, 104)),
    lines = [name];
  if (s < 74) {
    const q = name.split(" ");
    let best = 1e9;
    for (let i = 1; i < q.length; i++) {
      const L = [q.slice(0, i).join(" "), q.slice(i).join(" ")],
        m = Math.max(...L.map((t) => wide(t, 78)));
      if (m < best) {
        best = m;
        lines = L;
      }
    }
    s = Math.min(78, (78 * 790) / best);
  } // a long name takes two lines
  f.lay(
    (c) => {
      c.font = `680 ${s}px Hanken`;
      c.letterSpacing = "-1px";
      lines.forEach((t, i) => c.fillText(t, 122, lines.length > 1 ? 1202 + i * 74 : 1244));
    },
    { h: 0.3, w: 6, text: true }
  );
  f.lay(
    (c) => {
      c.font = `560 ${lines.length > 1 ? 44 : 52}px Hanken`;
      c.fillText(domain, 124, lines.length > 1 ? 1340 : 1324);
    },
    { h: 0.2, w: 4, text: true }
  );
}
/* ---------------- what is cut into the ground of the window ---------------- */
function ground(f, rank, X, Y) {
  if (rank === 2)
    f.lay(
      (c) => {
        inField(c);
        c.lineWidth = 2.6;
        for (let i = 0; i < 150; i++) {
          const a = (i / 150) * 2 * Math.PI;
          c.beginPath();
          c.moveTo(X + 40 * Math.cos(a), Y + 40 * Math.sin(a));
          c.lineTo(X + 900 * Math.cos(a), Y + 900 * Math.sin(a));
          c.stroke();
        }
      },
      { h: 0.045, w: 1.6, mode: "cut" }
    );
  if (rank === 3)
    f.lay(
      (c) => {
        inField(c);
        c.lineWidth = 3.6;
        for (let k = 0; k < 36; k++) {
          c.beginPath();
          for (let i = 0; i <= 120; i++) {
            const a = (i / 120) * 2 * Math.PI,
              r = 330 + 250 * Math.cos(5 * a);
            const q = a + (k / 36) * 2 * Math.PI * 0.2;
            c.lineTo(X + r * Math.cos(q), Y + r * Math.sin(q));
          }
          c.closePath();
          c.stroke();
        }
      },
      { h: 0.06, w: 2, mode: "cut" }
    );
}
/* ---------------- the art ---------------- */
const label = (f, t, x, y, s, o = {}) =>
  f.lay(
    (c) => {
      c.font = `${o.up ? "560" : "400"} ${s}px ${o.up ? "Hanken" : "Stix"}`;
      if (!o.up) {
        c.lineWidth = 1.6;
      }
      c.textAlign = "center";
      c.textBaseline = "alphabetic";
      c.fillText(t, x, y);
      if (!o.up) c.strokeText(t, x, y);
    },
    { h: 0.34, w: 5, ink: "fill", art: true }
  );
function circle(f) {
  const X = 520,
    Y = 588,
    R = 292,
    at = (d, r = R) => [
      X + r * Math.cos((d * Math.PI) / 180),
      Y - r * Math.sin((d * Math.PI) / 180),
    ];
  const a = 212,
    b = 322,
    p = 68,
    A = at(a),
    B = at(b),
    Q = at(p),
    ln = (c, ...q) => {
      c.beginPath();
      q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    };
  const O = [X, Y];
  const o1 = (w, d = 0) => ({ h: 0.42, w: w / 2 + d, ink: "fill", art: true });
  // the protractor round it: a mark each 5 degrees, longer each 10, longest each 30
  f.lay(
    (c) => {
      c.lineWidth = 60;
      c.beginPath();
      c.arc(X, Y, 398, 0, 7);
      c.stroke();
    },
    { h: 0.12, w: 7, art: true }
  );
  f.lay(
    (c) => {
      for (let d = 0; d < 360; d += 5) {
        const l = d % 30 === 0 ? 42 : d % 10 === 0 ? 30 : 17;
        c.lineWidth = d % 30 === 0 ? 7 : 4.5;
        c.lineCap = "butt";
        ln(c, at(d, 372), at(d, 372 + l));
        c.stroke();
      }
    },
    { h: 0.12, w: 3, mode: "cut", eng: true, ink: "fill" }
  );
  // the triangle the two chords make with the arc, a low step up; then the two angles' own wedges
  f.lay(
    (c) => {
      ln(c, Q, A);
      c.arc(X, Y, R, (-a * Math.PI) / 180, (-b * Math.PI) / 180, true);
      c.closePath();
      c.fill();
    },
    { h: 0.1, w: 8, art: true }
  );
  const wedge = (P, U, V, r) => (c) => {
    const u = Math.atan2(U[1] - P[1], U[0] - P[0]),
      v = Math.atan2(V[1] - P[1], V[0] - P[0]);
    c.beginPath();
    c.moveTo(...P);
    c.arc(...P, r, v, u, false);
    c.closePath();
    c.fill();
  };
  f.lay(wedge(O, A, B, 92), { h: 0.13, w: 8, art: true, ink: "edge" });
  f.lay(wedge(Q, A, B, 128), { h: 0.13, w: 8, art: true, ink: "edge" });
  f.lay((c) => {
    c.lineWidth = 15;
    ln(c, A, Q, B);
    c.stroke();
  }, o1(15));
  f.lay((c) => {
    c.lineWidth = 15;
    ln(c, A, O, B);
    c.stroke();
  }, o1(15));
  f.lay(
    (c) => {
      c.lineWidth = 17;
      c.beginPath();
      c.arc(X, Y, R, 0, 7);
      c.stroke();
    },
    { h: 0.45, w: 8.5, ink: "fill", art: true }
  );
  f.lay(
    (c) => {
      c.lineWidth = 36;
      c.beginPath();
      c.arc(X, Y, R, (-a * Math.PI) / 180, (-b * Math.PI) / 180, true);
      c.stroke();
    },
    { h: 0.34, w: 18, ink: "fill", art: true }
  ); // the arc both angles stand on
  f.lay(
    (c) => {
      for (const q of [A, B, Q, O]) {
        c.beginPath();
        c.arc(...q, 17, 0, 7);
        c.fill();
      }
    },
    { h: 0.4, w: 17, ink: "fill", art: true }
  );
  label(f, "A", ...((q) => [q[0], q[1] + 14])(at(a + 1, 340)), 52);
  label(f, "B", ...((q) => [q[0], q[1] + 14])(at(b - 1, 340)), 52);
  label(f, "P", ...((q) => [q[0] + 2, q[1] + 18])(at(p, 340)), 52);
  label(f, "O", X - 34, Y - 22, 54);
  const mid = at((a + b) / 2, 142);
  label(f, "2θ", mid[0], mid[1] + 18, 70);
  const dir = [(A[0] + B[0]) / 2 - Q[0], (A[1] + B[1]) / 2 - Q[1]],
    n = Math.hypot(...dir);
  label(f, "θ", Q[0] + (dir[0] / n) * 168 - 6, Q[1] + (dir[1] / n) * 168 + 18, 66);
}
function parabola(f) {
  const U = 116,
    X = 404,
    Y = 500,
    at = (x, y) => [X + x * U, Y - y * U],
    ln = (c, ...q) => {
      c.beginPath();
      q.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    },
    y = (x) => (x + 1) * (x - 3);
  const curve = (c, a, b) => {
    for (let i = 0; i <= 160; i++) {
      const x = a + ((b - a) * i) / 160;
      c.lineTo(...at(x, y(x)));
    }
  };
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = 3.6;
      for (let i = -3; i <= 5; i++) {
        ln(c, at(i, 5), at(i, -6));
        c.stroke();
      }
      for (let i = -5; i <= 4; i++) {
        ln(c, at(-4, i), at(6, i));
        c.stroke();
      }
    },
    { h: 0.07, w: 2, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      curve(c, -1, 3);
      c.closePath();
      c.fill();
    },
    { h: 0.12, w: 9, art: true, ink: null }
  ); // between its roots it lies under the axis
  const arrow = (P, a, w) => (c) => {
    c.save();
    c.translate(...P);
    c.rotate(a);
    c.beginPath();
    c.moveTo(20, 0);
    c.quadraticCurveTo(-8, -7, -26, -19);
    c.quadraticCurveTo(-17, 0, -26, 19);
    c.quadraticCurveTo(-8, 7, 20, 0);
    c.fill();
    c.restore();
  };
  const ax = { h: 0.3, w: 5, art: true, ink: "fill" };
  f.lay((c) => {
    c.lineWidth = 9;
    ln(c, at(-2.55, 0), at(4.45, 0));
    c.stroke();
    arrow(at(4.5, 0), 0)(c);
    for (let i = -2; i <= 4; i++)
      if (i) {
        c.lineWidth = 6;
        ln(c, at(i, 0.11), at(i, -0.11));
        c.stroke();
      }
  }, ax);
  f.lay((c) => {
    c.lineWidth = 9;
    ln(c, at(0, 3.25), at(0, -4.85));
    c.stroke();
    arrow(at(0, 3.3), -Math.PI / 2)(c);
    for (let i = -4; i <= 3; i++)
      if (i) {
        c.lineWidth = 6;
        ln(c, at(0.11, i), at(-0.11, i));
        c.stroke();
      }
  }, ax);
  f.lay(
    (c) => {
      c.lineWidth = 6.5;
      c.setLineDash([17, 17]);
      ln(c, at(1, 3.2), at(1, -3.7));
      c.stroke();
    },
    { h: 0.2, w: 3.2, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = 21;
      c.beginPath();
      curve(c, -1.52, 3.52);
      c.stroke();
      for (const s of [-1, 1]) {
        const x = 1 + s * 2.54;
        c.save();
        const P = at(x, y(x));
        c.translate(...P);
        c.rotate(Math.atan2(-(2 * x - 2) * s, s));
        c.beginPath();
        c.moveTo(38, 0);
        c.quadraticCurveTo(-4, -10, -22, -32);
        c.quadraticCurveTo(-14, 0, -22, 32);
        c.quadraticCurveTo(-4, 10, 38, 0);
        c.fill();
        c.restore();
      }
    },
    { h: 0.62, w: 13, art: true, ink: "fill" }
  );
  f.lay(
    (c) => {
      for (const q of [at(-1, 0), at(3, 0), at(1, -4)]) {
        c.beginPath();
        c.arc(...q, 23, 0, 7);
        c.fill();
      }
    },
    { h: 0.34, w: 22, art: true, ink: "fill" }
  );
  label(f, "−1", at(-1, 0)[0] - 52, at(0, 0)[1] + 66, 62);
  label(f, "3", at(3, 0)[0] + 42, at(0, 0)[1] + 66, 62);
  label(f, "(1, −4)", at(2.3, 0)[0], at(0, -4.32)[1], 62);
  label(f, "x", at(4.32, 0)[0], at(0, 0)[1] - 34, 56);
  label(f, "y", at(0, 0)[0] - 42, at(0, 3.08)[1], 56);
}
function pine(f, x, y, h, base) {
  // boughs in tiers, each with its own drooping, ragged edge
  const tiers = Math.round(h / 21);
  f.lay(
    (c) => {
      c.fillRect(x - h * 0.02, y - h * 0.16, h * 0.04, h * 0.17);
    },
    { h: 0.12, w: 4, mode: "over", base, art: true, ink: "edge", inkW: 1.8 }
  );
  for (let k = 0; k < tiers; k++) {
    const t = 1 - k / tiers,
      yy = y - h * 0.1 - (h * 0.86 * k) / tiers,
      w = h * 0.23 * Math.pow(t, 0.85) + 5,
      up = h * 0.2 * (0.5 + 0.5 * t) + 6;
    f.lay(
      (c) => {
        c.beginPath();
        c.moveTo(x, yy - up);
        const n = 5;
        for (const s of [1, -1]) {
          for (let i = 0; i <= n; i++) {
            const u = s > 0 ? i / n : 1 - i / n,
              X = x + s * w * u,
              Yt = yy - up * Math.pow(1 - u, 1.5) + w * 0.2 * u;
            if (s > 0) {
              c.lineTo(X, Yt - 2);
            }
          }
          if (s > 0)
            for (let i = n; i >= -n; i--) {
              const u = i / n;
              c.lineTo(x + w * u + ran(-1.5, 1.5), yy + w * 0.24 * Math.abs(u) + ran(3, 10));
              c.lineTo(x + w * (u - 0.5 / n), yy + w * 0.2 * Math.abs(u) - 4);
            }
        }
        for (let i = n; i >= 0; i--) {
          const u = i / n;
          c.lineTo(x - w * u, yy - up * Math.pow(1 - u, 1.5) + w * 0.2 * u - 2);
        }
        c.fill();
      },
      {
        h: 0.13,
        w: 7,
        mode: "over",
        base: base + 0.012 * k,
        art: true,
        ink: k % 2 ? null : "edge",
        inkW: 1.8,
      }
    );
  }
}
function bridge(f) {
  seed = 11;
  const X = 520,
    YC = 806,
    R = 226,
    T = 58,
    deck = (x) => 500 + 0.00026 * (x - X) * (x - X);
  const ridge = (pts, h, base, inkW) =>
    f.lay(
      (c) => {
        inField(c);
        c.beginPath();
        c.moveTo(60, 900);
        pts.forEach((p) => c.lineTo(...p));
        c.lineTo(980, 900);
        c.fill();
      },
      { h, w: 46, shape: "bevel", mode: "over", base, art: true, ink: "edge", inkW }
    );
  // the mountains behind, each with its faces
  const M1 = [
      [60, 430],
      [130, 372],
      [168, 392],
      [262, 268],
      [300, 300],
      [338, 262],
      [420, 372],
      [470, 344],
      [560, 410],
      [980, 520],
    ],
    M2 = [
      [60, 560],
      [420, 520],
      [520, 420],
      [585, 368],
      [622, 384],
      [716, 232],
      [752, 262],
      [790, 236],
      [872, 340],
      [908, 326],
      [980, 400],
    ];
  ridge(M1, 0.1, 0, 2.4);
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = 5;
      const v = (x, y, ...q) => {
        c.beginPath();
        c.moveTo(x, y);
        q.forEach((p) => c.lineTo(...p));
        c.stroke();
      };
      v(262, 268, [246, 330], [272, 372], [240, 440], [262, 500]);
      v(338, 262, [330, 322], [362, 366], [350, 430], [388, 480]);
      v(300, 300, [296, 360], [316, 410]);
      v(130, 372, [120, 420], [146, 470]);
      v(246, 330, [206, 372], [196, 420]);
    },
    { h: 0.06, w: 2.6, mode: "cut", eng: true }
  );
  ridge(M2, 0.12, 0.05, 2.4);
  f.lay(
    (c) => {
      inField(c);
      c.lineWidth = 5;
      const v = (...q) => {
        c.beginPath();
        q.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
        c.stroke();
      };
      v([716, 232], [700, 300], [728, 344], [690, 410], [712, 470]);
      v([790, 236], [798, 306], [768, 350], [800, 420], [786, 480]);
      v([700, 300], [656, 346], [640, 410]);
      v([585, 368], [578, 420], [606, 462]);
      v([872, 340], [866, 400], [896, 450]);
    },
    { h: 0.06, w: 2.6, mode: "cut", eng: true }
  );
  f.lay(
    (c) => {
      c.lineWidth = 6;
      for (const [x, y, s] of [
        [452, 196, 1],
        [512, 168, 0.8],
        [560, 214, 0.7],
        [408, 236, 0.62],
      ]) {
        c.beginPath();
        c.moveTo(x - 34 * s, y - 8 * s);
        c.quadraticCurveTo(x - 14 * s, y - 20 * s, x, y);
        c.quadraticCurveTo(x + 14 * s, y - 20 * s, x + 34 * s, y - 8 * s);
        c.stroke();
      }
    },
    { h: 0.16, w: 3, art: true, ink: "fill" }
  );
  // the river: long ripples, closer together as they go back
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.rect(60, 800, 920, 320);
      c.fill();
    },
    { h: 0.02, w: 4, mode: "over", base: 0.02 }
  );
  f.lay(
    (c) => {
      inField(c);
      for (let k = 0; k < 15; k++) {
        const y = 826 + 6.5 * k + 0.95 * k * k;
        c.lineWidth = 3 + k * 0.32;
        for (let q = 0; q < 5; q++) {
          let x = ran(120, 860);
          const L = ran(60, 210);
          c.beginPath();
          for (let i = 0; i <= 24; i++) {
            const u = i / 24;
            c.lineTo(x + L * u, y + Math.sin(u * 9 + k) * (1.4 + 0.24 * k));
          }
          c.stroke();
        }
      }
    },
    { h: 0.1, w: 3.4, art: true, ink: "fill" }
  );
  // the wall of the bridge, course by course, then its arch of cut stones, its string course and parapet
  const wall = (c) => {
    c.beginPath();
    c.moveTo(60, deck(60));
    for (let x = 60; x <= 980; x += 10) c.lineTo(x, deck(x));
    c.lineTo(980, 860);
    c.lineTo(X + R + T, 860);
    c.lineTo(X + R + T, YC);
    c.arc(X, YC, R + T, 0, Math.PI, true);
    c.lineTo(X - R - T, 860);
    c.lineTo(60, 860);
    c.closePath();
  };
  f.lay(
    (c) => {
      inField(c);
      wall(c);
      c.fill();
    },
    { h: 0.12, w: 5, mode: "over", base: 0.14, art: true }
  );
  f.lay(
    (c) => {
      inField(c);
      wall(c);
      c.clip();
      let k = 0;
      for (let y = 506; y < 860; y += 36, k++) {
        let x = 40 + (k % 2) * 34;
        while (x < 980) {
          const w = ran(54, 92);
          rr(c, x + 2.5, y + 2.5 + ran(0, 1.5), w - 5, 31, 5);
          c.fill();
          x += w;
        }
      }
    },
    { h: 0.17, w: 9, art: true, ink: "edge", inkW: 1.5 }
  );
  f.lay(
    (c) => {
      const n = 17;
      for (let i = 0; i < n; i++) {
        const a0 = Math.PI + (Math.PI * i) / n + 0.008,
          a1 = Math.PI + (Math.PI * (i + 1)) / n - 0.008,
          key = i === 8,
          r0 = R - (key ? 12 : 0),
          r1 = R + T + (key ? 20 : i % 2 ? 0 : 9);
        c.beginPath();
        c.arc(X, YC, r1, a0, a1);
        c.arc(X, YC, r0, a1, a0, true);
        c.closePath();
        c.fill();
      }
      rr(c, X - R - T, YC + 2, T - 2, 50, 4);
      c.fill();
      rr(c, X + R + 2, YC + 2, T - 2, 50, 4);
      c.fill();
    },
    { h: 0.27, w: 10, mode: "over", base: 0.27, art: true, ink: "edge", inkW: 2.4 }
  );
  const band = (o, t) => (c) => {
    inField(c);
    c.beginPath();
    for (let x = 60; x <= 980; x += 10) c.lineTo(x, deck(x) + o);
    for (let x = 980; x >= 60; x -= 10) c.lineTo(x, deck(x) + o + t);
    c.fill();
  };
  f.lay(band(-66, 62), { h: 0.05, w: 4, mode: "over", base: 0.22, art: true });
  f.lay(
    (c) => {
      inField(c);
      for (let r = 0; r < 2; r++) {
        let x = 30 + r * 38;
        while (x < 980) {
          const w = ran(66, 96),
            y = deck(x + w / 2) - 62 + r * 29;
          c.save();
          c.translate(x + w / 2, y + 13);
          c.rotate(Math.atan(0.00052 * (x + w / 2 - X)));
          rr(c, -w / 2 + 2, -12, w - 4, 26, 5);
          c.fill();
          c.restore();
          x += w;
        }
      }
    },
    { h: 0.16, w: 8, art: true, ink: "edge", inkW: 1.5 }
  );
  f.lay(band(-8, 17), { h: 0.16, w: 8, mode: "over", base: 0.36, art: true, ink: "edge" });
  f.lay(band(-88, 24), { h: 0.18, w: 11, mode: "over", base: 0.38, art: true, ink: "edge" });
  // the two banks: ledges of rock with grass along their tops
  for (const s of [-1, 1]) {
    const m = (x) => (s < 0 ? x : 1040 - x);
    const L = [
      [
        [60, 640],
        [150, 652],
        [214, 690],
        [246, 748],
        [300, 772],
        [322, 838],
        [392, 862],
        [404, 900],
        [60, 940],
      ],
      [
        [60, 742],
        [128, 752],
        [186, 798],
        [236, 812],
        [276, 868],
        [338, 886],
        [352, 926],
        [60, 990],
      ],
      [
        [60, 846],
        [112, 850],
        [160, 890],
        [214, 902],
        [248, 950],
        [284, 962],
        [60, 1120],
      ],
    ];
    L.forEach((p, k) => {
      f.lay(
        (c) => {
          inField(c);
          c.beginPath();
          p.forEach(([x, y], i) => (i ? c.lineTo(m(x), y) : c.moveTo(m(x), y)));
          c.closePath();
          c.fill();
        },
        {
          h: 0.2,
          w: 24,
          shape: "bevel",
          mode: "over",
          base: 0.34 + 0.09 * k,
          art: true,
          ink: "edge",
        }
      );
      f.lay(
        (c) => {
          inField(c);
          c.lineWidth = 4;
          for (let i = 1; i < p.length - 2; i++) {
            const [x, y] = p[i];
            c.beginPath();
            c.moveTo(m(x), y + 4);
            c.lineTo(m(x - 14 + ran(-8, 8)), y + 34);
            c.lineTo(m(x - 4 + ran(-8, 8)), y + 66);
            c.stroke();
          }
        },
        { h: 0.07, w: 2.4, mode: "cut" }
      );
      f.lay(
        (c) => {
          inField(c);
          for (let i = 0; i < 3; i++) {
            const [x0, y0] = p[i],
              [x1, y1] = p[i + 1];
            const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 6);
            for (let j = 0; j < n; j++) {
              const u = j / n,
                x = x0 + (x1 - x0) * u,
                y = y0 + (y1 - y0) * u,
                h = ran(16, 34),
                q = ran(-10, 10);
              c.beginPath();
              c.moveTo(m(x) - 3, y + 8);
              c.quadraticCurveTo(m(x) - 2 + q * 0.2, y - h * 0.5, m(x) + q, y - h);
              c.quadraticCurveTo(m(x) + 3 + q * 0.3, y - h * 0.4, m(x) + 4, y + 8);
              c.fill();
            }
          }
        },
        { h: 0.1, w: 3, art: true, ink: k ? null : "fill" }
      );
    });
  }
  pine(f, 150, 660, 300, 0.42);
  pine(f, 912, 664, 250, 0.42);
  pine(f, 238, 716, 176, 0.5);
  pine(f, 838, 700, 160, 0.5);
}
function temple(f) {
  const X = 520,
    rect =
      (x, y, w, h, r = 3) =>
      (c) => {
        rr(c, x, y, w, h, r);
        c.fill();
      };
  // a hill behind, and the ground it stands on
  f.lay(
    (c) => {
      inField(c);
      c.beginPath();
      c.moveTo(60, 700);
      c.bezierCurveTo(200, 560, 300, 640, 420, 600);
      c.bezierCurveTo(600, 520, 780, 560, 980, 640);
      c.lineTo(980, 1120);
      c.lineTo(60, 1120);
      c.fill();
    },
    { h: 0.06, w: 30, shape: "bevel", mode: "over", base: 0, ink: "edge" }
  );
  [
    [96, 1000, 848, 56],
    [128, 952, 784, 48],
    [160, 906, 720, 46],
  ].forEach(([x, y, w, h], i) => {
    f.lay(rect(x, y, w, h), {
      h: 0.13,
      w: 7,
      mode: "over",
      base: 0.5 - 0.09 * i,
      art: true,
      ink: "edge",
    });
    f.lay(
      (c) => {
        c.lineWidth = 3;
        const n = 7 - i;
        for (let k = 1; k < n; k++) {
          const q = x + (w * (k + (i % 2) * 0.35)) / n;
          if (q < x + w - 20) {
            c.beginPath();
            c.moveTo(q, y + 6);
            c.lineTo(q, y + h - 5);
            c.stroke();
          }
        }
      },
      { h: 0.06, w: 1.8, mode: "cut" }
    );
  });
  f.lay(rect(186, 520, 668, 388), { h: 0.02, w: 6, mode: "over", base: 0.02, art: true }); // the shade behind the columns
  f.lay(rect(432, 640, 176, 268, 4), {
    h: 0.08,
    w: 5,
    mode: "over",
    base: 0.03,
    art: true,
    ink: "edge",
  });
  f.lay(rect(450, 660, 140, 248, 2), { h: 0.07, w: 4, mode: "cut" }); // its door
  // four columns: they swell a little, have hollows cut down them, and carry a cushion and a slab
  for (const cx0 of [232, 424, 616, 808]) {
    const y0 = 548,
      y1 = 906,
      half = (y) => {
        const u = (y - y0) / (y1 - y0);
        return 34 + 12 * u + 3.2 * Math.sin(u * Math.PI);
      };
    const shaft = (c) => {
      c.beginPath();
      for (let y = y0; y <= y1; y += 6) c.lineTo(cx0 + half(y), y);
      for (let y = y1; y >= y0; y -= 6) c.lineTo(cx0 - half(y), y);
      c.closePath();
    };
    f.lay(
      (c) => {
        shaft(c);
        c.fill();
      },
      { h: 0.42, w: 44, mode: "over", base: 0.16, art: true, ink: "edge" }
    );
    f.lay(
      (c) => {
        shaft(c);
        c.clip();
        for (let k = -4; k <= 4; k++) {
          const s0 = Math.sin(((k - 0.38) / 4.6) * Math.PI * 0.5),
            s1 = Math.sin(((k + 0.38) / 4.6) * Math.PI * 0.5);
          c.beginPath();
          for (let y = y0 + 14; y <= y1 - 12; y += 6) c.lineTo(cx0 + half(y) * s0, y);
          for (let y = y1 - 12; y >= y0 + 14; y -= 6) c.lineTo(cx0 + half(y) * s1, y);
          c.closePath();
          c.fill();
        }
      },
      { h: 0.11, w: 5, mode: "cut", eng: true, ink: null }
    );
    f.lay(
      (c) => {
        c.beginPath();
        c.moveTo(cx0 - 35, 550);
        c.bezierCurveTo(cx0 - 40, 534, cx0 - 54, 532, cx0 - 58, 520);
        c.lineTo(cx0 + 58, 520);
        c.bezierCurveTo(cx0 + 54, 532, cx0 + 40, 534, cx0 + 35, 550);
        c.fill();
      },
      { h: 0.22, w: 14, mode: "over", base: 0.42, art: true, ink: "edge" }
    );
    f.lay(rect(cx0 - 64, 500, 128, 22), {
      h: 0.12,
      w: 5,
      mode: "over",
      base: 0.56,
      art: true,
      ink: "edge",
    });
  }
  // the beam they hold: its plain course, then the carved one, then the eave
  f.lay(rect(160, 440, 720, 62), {
    h: 0.14,
    w: 7,
    mode: "over",
    base: 0.5,
    art: true,
    ink: "edge",
  });
  f.lay(
    (c) => {
      c.font = "640 38px Hanken";
      c.letterSpacing = "9px";
      c.textAlign = "center";
      c.fillText("MAIN IDEA", X + 4, 485);
    },
    { h: 0.13, w: 3, mode: "cut", eng: true, ink: "fill" }
  );
  f.lay(rect(160, 376, 720, 62), {
    h: 0.06,
    w: 4,
    mode: "over",
    base: 0.44,
    art: true,
    ink: "edge",
  });
  f.lay(
    (c) => {
      for (let i = 0; i <= 12; i++) {
        const x = 166 + (i * (708 - 48)) / 12;
        for (let k = 0; k < 3; k++) {
          rr(c, x + k * 16.5, 381, 13, 54, 2);
          c.fill();
        }
      }
    },
    { h: 0.13, w: 5, art: true, ink: "edge", inkW: 1.4 }
  );
  f.lay(rect(134, 350, 772, 26), {
    h: 0.16,
    w: 8,
    mode: "over",
    base: 0.6,
    art: true,
    ink: "edge",
  });
  // the roof's gable, with an open book carved in it
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(150, 350);
      c.lineTo(X, 196);
      c.lineTo(890, 350);
      c.fill();
    },
    { h: 0.05, w: 6, mode: "over", base: 0.36, art: true }
  );
  f.lay(
    (c) => {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(X, 268);
        c.bezierCurveTo(X + s * 30, 246, X + s * 74, 250, X + s * 104, 262);
        c.lineTo(X + s * 104, 328);
        c.bezierCurveTo(X + s * 74, 316, X + s * 30, 314, X, 332);
        c.fill();
      }
    },
    { h: 0.2, w: 20, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      c.lineWidth = 3.4;
      for (const s of [-1, 1])
        for (let k = 0; k < 4; k++) {
          const y = 272 + k * 12;
          c.beginPath();
          c.moveTo(X + s * 16, y + 1);
          c.bezierCurveTo(X + s * 36, y - 10, X + s * 66, y - 9, X + s * 90, y - 1);
          c.stroke();
        }
      c.beginPath();
      c.moveTo(X, 270);
      c.lineTo(X, 330);
      c.stroke();
    },
    { h: 0.08, w: 2, mode: "cut" }
  );
  f.lay(
    (c) => {
      c.beginPath();
      c.moveTo(118, 352);
      c.lineTo(X, 180);
      c.lineTo(922, 352);
      c.lineTo(860, 352);
      c.lineTo(X, 210);
      c.lineTo(180, 352);
      c.closePath();
      c.fill();
    },
    { h: 0.24, w: 11, mode: "over", base: 0.52, art: true, ink: "edge" }
  );
  f.lay(
    (c) => {
      for (const [x, y, s] of [
        [X, 176, 1],
        [140, 338, 0.72],
        [900, 338, 0.72],
      ])
        for (let k = -2; k <= 2; k++) {
          c.save();
          c.translate(x, y + 6);
          c.rotate(k * 0.5);
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(-12 * s, -28 * s, 0, (-58 + Math.abs(k) * 8) * s);
          c.quadraticCurveTo(12 * s, -28 * s, 0, 0);
          c.fill();
          c.restore();
        }
    },
    { h: 0.2, w: 7, mode: "over", base: 0.5, art: true, ink: "edge" }
  );
}
const SKILLS = {
  circle: {
    name: "Circle theorems",
    domain: "Geometry and Trigonometry",
    art: circle,
    c: [520, 588],
  },
  quad: { name: "Quadratic graphs", domain: "Advanced Math", art: parabola, c: [520, 964] },
  trans: { name: "Transitions", domain: "Expression of Ideas", art: bridge, c: [520, 560] },
  detail: {
    name: "Supporting details",
    domain: "Information and Ideas",
    art: temple,
    c: [520, 330],
  },
};
/** fam: only the metals have their ground engraved. Returns two sheets of four values each. */
function makeFace(skill, rank, fam) {
  const s = SKILLS[skill];
  seed = 1 + [...skill].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 99991, 7);
  const f = new Face();
  frame(f, rank);
  s.art(f);
  plate(f, s.name, s.domain);
  if (fam === "A") {
    const g = new Face();
    ground(g, rank, ...s.c);
    for (let i = 0; i < W * H; i++) f.h[i] += g.h[i] * (1 - f.art[i]);
  }
  box(f.h, 1);
  const n = W * H,
    a = new Float32Array(n * 4),
    b = new Float32Array(n * 4),
    wide = box(Float32Array.from(f.h), 12);
  for (let i = 0; i < n; i++) {
    const x = i % W,
      y = (i / W) | 0,
      F = x > FX0 && x < FX1 && y > FY0 && y < FY1 ? 1 : 0;
    a[i * 4] = f.h[i];
    a[i * 4 + 1] = F;
    a[i * 4 + 2] = F ? f.ink[i] : 0;
    a[i * 4 + 3] = f.eng[i];
    b[i * 4] = f.art[i];
    b[i * 4 + 1] = f.text[i];
    b[i * 4 + 2] = wide[i];
    b[i * 4 + 3] = 0;
  }
  return { a, b };
}
