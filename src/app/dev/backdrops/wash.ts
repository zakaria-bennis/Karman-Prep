// D, "Watercolor": a valley at dusk (or morning) painted in code the way watercolor builds up: each shape
// is laid down as dozens of thin, slightly different washes, so its edges bloom and its body is uneven,
// then the paper's grain is pressed into it. Painted once when the page opens; only two cloud washes
// move afterwards, and they move by CSS transform. Dev only (/dev/backdrops).

export type Pt = [number, number];

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(r: () => number) {
  return Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
}

/** Splits every edge and pushes the new point off the line: the watercolor polygon trick. */
function deform(poly: Pt[], depth: number, spread: number, r: () => number, vary?: number[]): Pt[] {
  let pts = poly;
  let vs = vary ?? poly.map(() => 0.5 + r());
  for (let d = 0; d < depth; d++) {
    const next: Pt[] = [];
    const nv: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const v = (vs[i] + vs[(i + 1) % vs.length]) / 2;
      const s = len * spread * v;
      next.push(a);
      nv.push(vs[i]);
      next.push([(a[0] + b[0]) / 2 + gauss(r) * s, (a[1] + b[1]) / 2 + gauss(r) * s]);
      nv.push(v * (0.85 + r() * 0.3));
    }
    pts = next;
    vs = nv;
  }
  return pts;
}

function fill(g: CanvasRenderingContext2D, pts: Pt[]) {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fill();
}

/** One watercolor shape: many thin layers of the same pigment. */
export function wash(
  g: CanvasRenderingContext2D,
  base: Pt[],
  color: string,
  r: () => number,
  { layers = 36, alpha = 0.04, spread = 0.09, depth = 4 } = {}
) {
  const shaped = deform(base, 2, spread * 0.6, r);
  const vary = shaped.map(() => 0.4 + r() * 1.2);
  g.fillStyle = color;
  for (let k = 0; k < layers; k++) {
    g.globalAlpha = alpha * (0.6 + r() * 0.8);
    fill(g, deform(shaped, depth, spread, r, vary));
  }
  g.globalAlpha = 1;
}

/** A ridge line across the whole width, from a few octaves of smooth random steps. */
export function ridge(w: number, h: number, y: number, amp: number, r: () => number): Pt[] {
  const n = 9;
  const ys = Array.from({ length: n + 1 }, () => r());
  const pts: Pt[] = [[-w * 0.1, h * 1.05]];
  for (let i = 0; i <= 48; i++) {
    const x = (i / 48) * w * 1.2 - w * 0.1;
    const f = (i / 48) * n;
    const k = Math.floor(f);
    const u = f - k;
    const s = u * u * (3 - 2 * u);
    const big = ys[k] * (1 - s) + ys[Math.min(n, k + 1)] * s;
    const small = Math.sin(i * 1.7 + ys[k] * 9) * 0.08 + Math.sin(i * 0.61 + ys[0] * 5) * 0.12;
    pts.push([x, y - (big + small) * amp]);
  }
  pts.push([w * 1.1, h * 1.05]);
  return pts;
}

const NIGHT = {
  paper: "#efe7d8",
  sky: ["#1b2550", "#24305e", "#2c2f5c"],
  glow: "#b78a83",
  glowHigh: "#5b5a86",
  ridges: ["#4d4f7d", "#383b67", "#272a52", "#1a1c3b", "#11122a"],
  mist: "#c9c1d6",
  moon: "#f3e9d2",
};
const DAY = {
  paper: "#f6f0e4",
  sky: ["#8fb1cf", "#a9c3d8", "#c3d3dd"],
  glow: "#efcf9f",
  glowHigh: "#d9dfe0",
  ridges: ["#b9c5cc", "#a8b7bd", "#97a9ad", "#879b9d", "#7a8f90"],
  mist: "#fbf6ec",
  moon: "#fffaf0",
};

/** Paints the valley onto `canvas` at its CSS size times `dpr`. Returns how long it took (ms). */
export function paintValley(canvas: HTMLCanvasElement, dark: boolean, dpr: number) {
  const t0 = performance.now();
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const c = dark ? NIGHT : DAY;
  const r = rng(20261205);
  const phone = w < 600;

  g.fillStyle = c.paper;
  g.fillRect(0, 0, w, h);

  // the sky: broad washes, darkest at the top
  const band = (y0: number, y1: number): Pt[] => [
    [-w * 0.1, y0],
    [w * 1.1, y0],
    [w * 1.1, y1],
    [-w * 0.1, y1],
  ];
  wash(g, band(-h * 0.2, h * 0.95), c.sky[2], r, { layers: 30, alpha: 0.05, spread: 0.05 });
  wash(g, band(-h * 0.2, h * 0.7), c.sky[1], r, { layers: 34, alpha: 0.06, spread: 0.06 });
  wash(g, band(-h * 0.2, h * 0.42), c.sky[0], r, { layers: 40, alpha: 0.07, spread: 0.07 });
  // the last light along the horizon, then a cooler band above it
  // (on a phone the paragraph sits right on this band, so it is painted thinner there)
  wash(g, band(h * 0.48, h * 0.7), c.glow, r, {
    layers: 26,
    alpha: phone && dark ? 0.03 : 0.05,
    spread: 0.08,
  });
  wash(g, band(h * 0.38, h * 0.52), c.glowHigh, r, { layers: 18, alpha: 0.04, spread: 0.1 });

  // the moon (night) or the low sun's haze (day), lifted out of the wash
  const mx = phone ? w * 0.74 : w * 0.78;
  const my = phone ? h * 0.2 : h * 0.24;
  const halo = g.createRadialGradient(mx, my, 0, mx, my, phone ? 110 : 190);
  halo.addColorStop(0, dark ? "rgba(243,233,210,0.30)" : "rgba(255,248,232,0.65)");
  halo.addColorStop(1, "rgba(243,233,210,0)");
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  if (dark) {
    const disc: Pt[] = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return [mx + Math.cos(a) * 15, my + Math.sin(a) * 15];
    });
    wash(g, disc, c.moon, r, { layers: 14, alpha: 0.16, spread: 0.04, depth: 3 });
  }

  // five ridges, back to front, each nearer one darker and sharper; a band of mist between them
  // on a phone the words run lower down the screen, so the hills sit lower too
  const tops = phone ? [0.67, 0.74, 0.81, 0.88, 0.95] : [0.6, 0.66, 0.73, 0.8, 0.88];
  const amps = [0.1, 0.12, 0.12, 0.13, 0.1];
  tops.forEach((top, i) => {
    wash(g, ridge(w, h, h * top, h * amps[i], r), c.ridges[i], r, {
      layers: 30 + i * 4,
      alpha: 0.055 + i * 0.012,
      spread: 0.045 - i * 0.004,
      depth: 4,
    });
    if (i < tops.length - 1) {
      wash(g, band(h * (top + 0.035), h * (top + 0.075)), c.mist, r, {
        layers: 16,
        alpha: dark ? 0.02 : 0.04,
        spread: 0.12,
      });
    }
  });

  // the paper: its grain, pressed into the pigment
  const grain = g.createImageData(canvas.width, canvas.height);
  const d = grain.data;
  const gr = rng(7);
  for (let i = 0; i < d.length; i += 4) {
    const v = gr();
    const n = v * v * 255;
    d[i] = d[i + 1] = d[i + 2] = n;
    d[i + 3] = 255;
  }
  const tile = document.createElement("canvas");
  tile.width = canvas.width;
  tile.height = canvas.height;
  tile.getContext("2d")!.putImageData(grain, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = dark ? 0.1 : 0.07;
  g.filter = "blur(0.6px)";
  g.drawImage(tile, 0, 0);
  g.filter = "none";
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  return performance.now() - t0;
}

/** One loose cloud wash on a transparent canvas, to drift across the sky. */
export function paintCloud(canvas: HTMLCanvasElement, dark: boolean, dpr: number, seed: number) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const r = rng(seed);
  const blob = (cx: number, cy: number, rx: number, ry: number): Pt[] =>
    Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2;
      return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry * (a > Math.PI ? 1 : 0.55)];
    });
  const col = dark ? "#6c6c98" : "#ffffff";
  for (let i = 0; i < 4; i++) {
    wash(
      g,
      blob(w * (0.25 + i * 0.17), h * (0.66 - r() * 0.08), w * (0.15 + r() * 0.07), h * 0.27),
      col,
      r,
      { layers: 22, alpha: dark ? 0.035 : 0.05, spread: 0.12, depth: 4 }
    );
  }
}
