// The animals and plants of the class's sea, drawn in code. Each faces right, about 100 units long, centered on 0,0.
export type C = CanvasRenderingContext2D;
// the server has no canvas, and draws none of this
const P = (d: string) =>
  typeof Path2D === "undefined" ? (null as unknown as Path2D) : new Path2D(d);

interface Look {
  h: number;
  back: string;
  side: string;
  belly: string;
  fin: string;
  mark?: (c: C, h: number) => void;
  round?: number;
}
const bodies = new Map<string, Path2D[]>();
function shapes(id: string, h: number) {
  let s = bodies.get(id);
  if (!s) {
    s = [
      P(
        `M50 1C40 ${-h * 0.72} 16 ${-h} -8 ${-h * 0.96}C-28 ${-h * 0.8} -40 ${-h * 0.3} -50 ${-h * 0.2}L-50 ${h * 0.2}C-40 ${h * 0.34} -26 ${h * 0.82} -6 ${h * 0.92}C18 ${h * 0.96} 41 ${h * 0.66} 50 1Z`
      ),
      P(
        `M2 0C-8 -3 -18 ${-h * 0.95} -30 ${-h * 1.05}C-25 ${-h * 0.45} -25 ${h * 0.45} -30 ${h * 1.05}C-18 ${h * 0.95} -8 3 2 0Z`
      ),
      P(
        `M22 ${-h * 0.8}C10 ${-h * 1.55} -14 ${-h * 1.6} -36 ${-h * 0.95}C-36 ${-h * 0.7} -36 ${-h * 0.5} -34 ${-h * 0.42}Z`
      ),
      P(`M4 ${h * 0.8}C-6 ${h * 1.45} -22 ${h * 1.4} -36 ${h * 0.86}L-34 ${h * 0.4}Z`),
      P(`M0 0C-6 -7 -20 -9 -25 -3C-21 5 -8 8 0 0Z`),
    ];
    bodies.set(id, s);
  }
  return s;
}
const LOOKS: Record<string, Look> = {
  minnow: { h: 13, back: "#7fb6c9", side: "#cfe9ee", belly: "#f3fbfa", fin: "#a9d0da" },
  clown: {
    h: 25,
    back: "#e9772f",
    side: "#f79a43",
    belly: "#ffbe6b",
    fin: "#f28a38",
    mark: (c, h) => {
      for (const [x, w] of [
        [25, 9],
        [-6, 11],
        [-37, 7],
      ]) {
        c.beginPath();
        c.moveTo(x + 3, -h * 1.1);
        c.quadraticCurveTo(x + w * 0.9, 0, x + 1, h * 1.1);
        c.lineTo(x - w, h * 1.1);
        c.quadraticCurveTo(x - w * 0.35, 0, x - w + 2, -h * 1.1);
        c.closePath();
        c.fillStyle = "#fff6ea";
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = "rgb(70 32 22 / 0.65)";
        c.stroke();
      }
    },
  },
  tang: {
    h: 27,
    back: "#2c56b8",
    side: "#4a86e0",
    belly: "#7fb4f0",
    fin: "#f5cf56",
    mark: (c, h) => {
      c.beginPath();
      c.moveTo(30, -h * 0.5);
      c.bezierCurveTo(6, -h * 1.1, -26, -h * 0.75, -50, -h * 0.1);
      c.bezierCurveTo(-24, h * 0.1, -14, -h * 0.35, 2, h * 0.05);
      c.bezierCurveTo(14, h * 0.25, 20, -h * 0.1, 30, -h * 0.5);
      c.fillStyle = "rgb(18 32 88 / 0.72)";
      c.fill();
    },
  },
  butterfly: {
    h: 37,
    back: "#eeb93b",
    side: "#fbdc6c",
    belly: "#fff1b5",
    fin: "#f3c548",
    mark: (c, h) => {
      c.lineWidth = 7;
      c.strokeStyle = "rgb(52 42 60 / 0.75)";
      c.beginPath();
      c.moveTo(30, -h);
      c.quadraticCurveTo(37, 0, 27, h);
      c.stroke();
      c.lineWidth = 2.6;
      c.strokeStyle = "rgb(190 122 40 / 0.55)";
      for (const x of [8, -4, -16, -28]) {
        c.beginPath();
        c.moveTo(x, -h);
        c.quadraticCurveTo(x + 7, 0, x - 3, h);
        c.stroke();
      }
    },
  },
};
const grads = new WeakMap<C, Map<string, CanvasGradient>>();
function shade(c: C, id: string, h: number, stops: string[]) {
  let m = grads.get(c);
  if (!m) grads.set(c, (m = new Map()));
  let g = m.get(id);
  if (!g) {
    g = c.createLinearGradient(0, -h, 0, h);
    stops.forEach((s, i) => g!.addColorStop([0, 0.45, 1][i] ?? 1, s));
    m.set(id, g);
  }
  return g;
}
/** beat: the tail's own clock. */
export function fish(c: C, id: string, beat: number) {
  const k = LOOKS[id],
    [body, tail, dorsal, anal, fin] = shapes(id, k.h);
  const sway = Math.sin(beat);
  c.save();
  c.translate(-47, sway * 1.2);
  c.scale(0.76 + 0.24 * Math.cos(beat), 1);
  c.rotate(sway * 0.05);
  c.fillStyle = k.fin;
  c.fill(tail);
  c.strokeStyle = "rgb(255 255 255 / 0.22)";
  c.lineWidth = 1.4;
  for (const y of [-0.6, -0.25, 0.25, 0.6]) {
    c.beginPath();
    c.moveTo(-6, y * k.h * 0.35);
    c.lineTo(-24, y * k.h);
    c.stroke();
  }
  c.restore();
  c.fillStyle = k.fin;
  c.globalAlpha *= 0.92;
  c.fill(dorsal);
  c.fill(anal);
  c.globalAlpha /= 0.92;
  c.fillStyle = shade(c, id, k.h, [k.back, k.side, k.belly]);
  c.fill(body);
  c.save();
  c.clip(body);
  k.mark?.(c, k.h);
  // light from above, the soft edge of a brush
  c.fillStyle = "rgb(255 255 255 / 0.2)";
  c.beginPath();
  c.ellipse(8, -k.h * 0.62, 34, k.h * 0.26, 0.06, 0, 7);
  c.fill();
  c.restore();
  c.save();
  c.translate(14, k.h * 0.2);
  c.rotate(0.35 + 0.35 * Math.sin(beat * 0.7));
  c.fillStyle = k.fin;
  c.fill(fin);
  c.strokeStyle = "rgb(60 40 40 / 0.18)";
  c.lineWidth = 1;
  c.stroke(fin);
  c.restore();
  if (id !== "minnow") {
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(35, -k.h * 0.16, 5, 0, 7);
    c.fill();
  }
  c.fillStyle = "#1b2030";
  c.beginPath();
  c.arc(id === "minnow" ? 36 : 36, -k.h * 0.16, 3.3, 0, 7);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(37.2, -k.h * 0.16 - 1.2, 1.1, 0, 7);
  c.fill();
}

const SHELL = P("M38 2C34 -20 10 -31 -14 -28C-34 -25 -47 -10 -50 3C-32 11 18 13 38 2Z");
const BELLY = P("M40 2C22 13 -30 13 -51 3C-38 17 -4 21 18 16C30 13 38 8 40 2Z");
const HEAD = P("M34 0C40 -10 52 -15 61 -11C69 -7 69 1 62 5C54 9 43 9 35 7Z");
const FLIP = P(
  "M4 -4C-2 8 -22 34 -44 42C-50 43 -51 38 -47 34C-34 22 -20 6 -12 -4C-8 -9 2 -9 4 -4Z"
);
const HIND = P("M0 -3C-8 -2 -22 6 -29 13C-32 17 -28 19 -23 17C-14 14 -2 9 3 3Z");
const SCUTES = [
  P("M20 -19L6 -25L-9 -21L-6 -6L14 -5Z"),
  P("M-12 -21L-27 -21L-36 -9L-28 -2L-9 -6Z"),
  P("M22 -17L31 -7L24 0L16 -4Z"),
  P("M-31 0L-40 -7L-46 1Z"),
];
export function turtle(c: C, beat: number) {
  const s = Math.sin(beat),
    skin = "#7fb58a";
  c.save();
  c.translate(20, 4);
  c.rotate(-0.25 + s * 0.5);
  c.scale(0.85, 0.85);
  c.fillStyle = "#4f8a70";
  c.fill(FLIP);
  c.restore();
  c.save();
  c.translate(-42, 5);
  c.rotate(-s * 0.22);
  c.fillStyle = "#5f9a78";
  c.fill(HIND);
  c.restore();
  c.fillStyle = skin;
  c.fill(HEAD);
  c.fillStyle = "#e9dcae";
  c.fill(BELLY);
  c.fillStyle = shade(c, "shell", 30, ["#a5894d", "#7c6a43", "#5b5a40"]);
  c.fill(SHELL);
  c.fillStyle = "rgb(214 186 112 / 0.5)";
  for (const p of SCUTES) c.fill(p);
  c.strokeStyle = "rgb(246 228 170 / 0.55)";
  c.lineWidth = 1.6;
  for (const p of SCUTES) c.stroke(p);
  c.fillStyle = "rgb(255 255 255 / 0.16)";
  c.beginPath();
  c.ellipse(-6, -23, 24, 4.5, -0.08, 0, 7);
  c.fill();
  c.fillStyle = "rgb(60 104 84 / 0.55)";
  for (const [x, y, r] of [
    [48, -7, 2.6],
    [42, -2, 2.2],
    [50, 1, 2],
  ]) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  c.fillStyle = "#16201e";
  c.beginPath();
  c.arc(59, -5, 2.5, 0, 7);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(59.9, -5.9, 0.9, 0, 7);
  c.fill();
  c.save();
  c.translate(17, 8);
  c.rotate(0.1 + s * 0.62);
  c.fillStyle = skin;
  c.fill(FLIP);
  c.strokeStyle = "rgb(233 246 214 / 0.35)";
  c.lineWidth = 1.4;
  c.stroke(FLIP);
  c.fillStyle = "rgb(60 104 84 / 0.4)";
  for (const [x, y, r] of [
    [-12, 8, 3],
    [-20, 17, 2.8],
    [-29, 26, 2.4],
    [-7, 1, 2.4],
  ]) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  c.restore();
}

export function ray(c: C, beat: number) {
  const s = Math.sin(beat),
    up = -30 * s,
    tip = Math.sin(beat - 0.7) * -38;
  c.strokeStyle = "#35527f";
  c.lineWidth = 2.4;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-34, 2);
  c.bezierCurveTo(-60, 4 + s * 3, -78, -2 - s * 5, -98, 4 + s * 4);
  c.stroke();
  // the far wing, then the body, then the near one
  c.fillStyle = "#2f4a78";
  c.beginPath();
  c.moveTo(30, -3);
  c.bezierCurveTo(14, up * 0.5 - 12, -6, tip - 14, -26, tip - 16);
  c.bezierCurveTo(-20, up * 0.4 - 4, -30, -4, -36, 0);
  c.closePath();
  c.fill();
  c.fillStyle = shade(c, "ray", 14, ["#5a7db3", "#42639a", "#dbe8f2"]);
  c.beginPath();
  c.moveTo(48, 0);
  c.bezierCurveTo(36, -12, -10, -13, -38, 1);
  c.bezierCurveTo(-10, 12, 32, 13, 48, 0);
  c.fill();
  c.fillStyle = "#4d72ab";
  c.beginPath();
  c.moveTo(34, 1);
  c.bezierCurveTo(16, up * -0.1 + 12, 2, -tip * 0.6 + 24, -22, -tip * 0.8 + 30);
  c.bezierCurveTo(-18, 16, -26, 6, -36, 2);
  c.closePath();
  c.fill();
  c.strokeStyle = "rgb(210 230 250 / 0.35)";
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = "#42639a";
  c.beginPath();
  c.moveTo(44, -3);
  c.quadraticCurveTo(56, -6, 58, 0);
  c.quadraticCurveTo(52, 1, 45, 3);
  c.fill();
  c.fillStyle = "#101a2c";
  c.beginPath();
  c.arc(37, -3, 2, 0, 7);
  c.fill();
  c.fillStyle = "rgb(225 238 250 / 0.5)";
  for (const [x, y] of [
    [14, -5],
    [2, -7],
    [-10, -5],
    [-20, -3],
  ]) {
    c.beginPath();
    c.arc(x, y, 1.7, 0, 7);
    c.fill();
  }
}

/** Upright: it does not turn. */
export function jelly(c: C, beat: number) {
  const s = Math.sin(beat),
    w = 30 + 4 * s,
    h = 34 - 5 * s;
  c.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const x = (i / 6 - 0.5) * w * 1.6;
    c.strokeStyle = i % 2 ? "rgb(255 205 226 / 0.5)" : "rgb(214 190 255 / 0.45)";
    c.lineWidth = i % 2 ? 3 : 1.6;
    c.beginPath();
    c.moveTo(x, 0);
    const l = (i % 2 ? 46 : 74) + 5 * s;
    c.bezierCurveTo(
      x + 6 * Math.sin(beat * 0.5 + i),
      l * 0.35,
      x * 0.7 - 8 * Math.sin(beat * 0.5 + i + 1),
      l * 0.7,
      x * 0.8 + 7 * Math.sin(beat * 0.5 + i + 2),
      l
    );
    c.stroke();
  }
  const g = c.createRadialGradient(-6, -h * 0.6, 2, 0, -h * 0.3, w * 1.2);
  g.addColorStop(0, "rgb(255 238 250 / 0.92)");
  g.addColorStop(0.55, "rgb(233 176 222 / 0.7)");
  g.addColorStop(1, "rgb(168 130 220 / 0.5)");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-w, 0);
  c.bezierCurveTo(-w, -h * 1.3, w, -h * 1.3, w, 0);
  for (let i = 4; i > 0; i--) {
    const a = -w + (i / 4) * 2 * w,
      b = -w + ((i - 1) / 4) * 2 * w;
    c.quadraticCurveTo((a + b) / 2, 7, b, 0);
  }
  c.fill();
  c.strokeStyle = "rgb(255 240 252 / 0.5)";
  c.lineWidth = 1.5;
  c.stroke();
}

const WHALE = P(
  "M50 -1C46 -12 26 -17 4 -16C-18 -15 -36 -7 -47 -3L-47 0C-34 4 -18 9 0 11C24 14 46 12 50 -1Z"
);
const THROAT = P("M50 0C42 6 20 5 4 5C-6 6 -14 8 -18 7C-8 11 22 15 38 10C46 7 49 4 50 0Z");
export function whale(c: C, beat: number) {
  const s = Math.sin(beat);
  c.save();
  c.translate(-46, -1);
  c.rotate(s * 0.16);
  c.fillStyle = "#3d6fa0";
  c.fill(P("M2 -2C-6 -2 -10 -11 -21 -13C-18 -7 -16 -3 -16 0C-17 4 -18 7 -20 11C-10 9 -6 3 2 2Z"));
  c.restore();
  c.fillStyle = shade(c, "whale", 16, ["#3d6fa0", "#4a80b0", "#7fb0d2"]);
  c.fill(WHALE);
  c.fillStyle = "rgb(190 222 238 / 0.55)";
  c.fill(THROAT);
  c.strokeStyle = "rgb(50 92 134 / 0.45)";
  c.lineWidth = 0.7;
  for (const y of [7, 9, 11]) {
    c.beginPath();
    c.moveTo(44, y - 3);
    c.quadraticCurveTo(20, y + 2, -8, y);
    c.stroke();
  }
  c.save();
  c.translate(16, 6);
  c.rotate(0.35 + s * 0.18);
  c.fillStyle = "#33628f";
  c.fill(P("M4 -2C0 6 -12 16 -20 18C-22 14 -14 4 -6 -2Z"));
  c.restore();
  c.fillStyle = "#10233a";
  c.beginPath();
  c.arc(35, -1, 1, 0, 7);
  c.fill();
}

export function crab(c: C, beat: number, snap: number) {
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = "#c9533f";
  c.lineWidth = 5;
  for (const d of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const l = Math.sin(beat + i * 2 + d) * 4;
      c.beginPath();
      c.moveTo(d * (22 - i * 3), 6 + i * 2);
      c.lineTo(d * (42 - i * 5) + l, 2 + i * 6);
      c.lineTo(d * (50 - i * 8) + l, 20 + i * 1.5);
      c.stroke();
    }
  for (const d of [-1, 1]) {
    c.save();
    c.translate(d * 27, -6);
    c.scale(d, 1);
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(-3, 4);
    c.lineTo(10, -8);
    c.stroke();
    c.translate(13, -14);
    c.rotate(-0.5);
    c.fillStyle = "#ec7a5b";
    c.beginPath();
    c.ellipse(0, 0, 11, 8, 0, 0.35 * snap, 6.283 - 0.35 * snap);
    c.lineTo(2, 0);
    c.fill();
    c.restore();
  }
  c.fillStyle = shade(c, "crab", 18, ["#f49a74", "#e66f52", "#c9533f"]);
  c.beginPath();
  c.ellipse(0, 4, 30, 18, 0, 0, 7);
  c.fill();
  c.fillStyle = "rgb(255 255 255 / 0.2)";
  c.beginPath();
  c.ellipse(-4, -6, 17, 4, 0, 0, 7);
  c.fill();
  for (const d of [-1, 1]) {
    c.strokeStyle = "#c9533f";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(d * 8, -11);
    c.lineTo(d * 9, -20);
    c.stroke();
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(d * 9, -22, 5, 0, 7);
    c.fill();
    c.fillStyle = "#1b2030";
    c.beginPath();
    c.arc(d * 9 + 1, -22, 2.7, 0, 7);
    c.fill();
  }
}
export function star(c: C) {
  c.fillStyle = "#f3a65e";
  c.strokeStyle = "#f3a65e";
  c.lineJoin = "round";
  c.lineWidth = 7;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - 1.4,
      r = i % 2 ? 10 : 25;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.62);
  }
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "rgb(255 236 200 / 0.75)";
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - 1.4;
    for (const r of [8, 16]) {
      c.beginPath();
      c.arc(Math.cos(a) * r, Math.sin(a) * r * 0.62, 1.6, 0, 7);
      c.fill();
    }
  }
}
/** A blade from 0,0 up, `h` tall, leaning by `lean` at its tip. */
export function blade(c: C, h: number, w: number, lean: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-w, 0);
  c.bezierCurveTo(-w * 1.1, -h * 0.4, lean * 0.35 - w, -h * 0.7, lean, -h);
  c.bezierCurveTo(lean * 0.35 + w, -h * 0.68, w * 1.1, -h * 0.35, w, 0);
  c.fill();
}
export function coral(c: C, h: number, color: string, sway: number) {
  c.strokeStyle = color;
  c.lineCap = "round";
  const arm = (x: number, y: number, a: number, l: number, w: number, n: number) => {
    const x2 = x + Math.cos(a) * l,
      y2 = y + Math.sin(a) * l;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a - 0.2) * l * 0.5, y + Math.sin(a - 0.2) * l * 0.5, x2, y2);
    c.stroke();
    if (n)
      for (const d of [-0.52, 0.42])
        arm(x2, y2, a + d + sway * 0.02 * (4 - n), l * 0.72, w * 0.76, n - 1);
  };
  arm(0, 0, -Math.PI / 2, h * 0.36, h * 0.1, 3);
}
