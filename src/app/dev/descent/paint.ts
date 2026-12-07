// The painted look of the descent: each layer laid down as thin watercolor washes on grainy paper (the
// technique of /dev/backdrops "D", which the founder liked), each on its own canvas so the scroll can
// slide them at different speeds. Drawn in screen pixels, once, in steps, when the page opens. Dev only.
import { rng, wash, type Pt } from "../backdrops/wash";
import type { Sky } from "./palettes";

/* -------------------------------------------------------------------------------- helpers */

/** mixes two #rrggbb colours */
export function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}

/** mixes two #rrggbb colours, as #rrggbb */
export function mixHex(a: string, b: string, t: number) {
  const v = [1, 3, 5].map((i) => {
    const x = parseInt(a.slice(i, i + 2), 16);
    return Math.round(x + (parseInt(b.slice(i, i + 2), 16) - x) * t)
      .toString(16)
      .padStart(2, "0");
  });
  return `#${v.join("")}`;
}
const mix2 = (a: string, b: string) => mixHex(a, b, 0.5);

/** the same colour, fully clear: a fade to it never passes through grey */
function clear(c: string) {
  if (c.startsWith("#")) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    return `rgba(${r},${g},${b},0)`;
  }
  return c.replace(/,\s*[\d.]+\)$/, ",0)");
}

/** paper grain pressed into whatever is painted, and only there */
export function grain(g: CanvasRenderingContext2D, amount: number) {
  const { width, height } = g.canvas;
  if (width < 2 || height < 2) return;
  const tile = document.createElement("canvas");
  tile.width = tile.height = 192;
  const t = tile.getContext("2d")!;
  const img = t.createImageData(192, 192);
  const r = rng(7);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = r();
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 - v * v * 255;
    img.data[i + 3] = 255;
  }
  t.putImageData(img, 0, 0);
  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const m = mask.getContext("2d")!;
  m.fillStyle = m.createPattern(tile, "repeat")!;
  m.fillRect(0, 0, width, height);
  m.globalCompositeOperation = "destination-in";
  m.drawImage(g.canvas, 0, 0);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = amount;
  g.drawImage(mask, 0, 0);
  g.restore();
  // hand the memory back at once: a page of many canvases is what a phone drops first
  mask.width = mask.height = tile.width = tile.height = 0;
}

const blob = (x: number, y: number, rx: number, ry: number, n = 14, flatTop = 1): Pt[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry * (Math.sin(a) < 0 ? flatTop : 1)];
  });

/** How strongly the low sun reaches a point across the screen: full beside it, a little far away. */
const sunNear = (s: Sky, x: number, w: number) =>
  0.18 + 0.82 * Math.exp(-(((x / w - s.sunX) / 0.32) ** 2));

/** The low sun catching a skyline from behind: a soft glow and a thin bright line just inside the edge,
 *  strongest beside the sun. Call it while painting "source-atop" on the shape, so only the inside lights. */
function rimLight(
  g: CanvasRenderingContext2D,
  line: Pt[],
  w: number,
  s: Sky,
  width: number,
  strength: number,
  lit: (k: number) => number = () => 1
) {
  g.save();
  g.strokeStyle = s.rim;
  g.lineJoin = g.lineCap = "round";
  for (const [lw, a, blur] of [
    [width * 6, 0.24, width * 2.5],
    [width, 0.45, 0],
  ] as const) {
    g.lineWidth = lw;
    g.filter = blur ? `blur(${blur}px)` : "none";
    for (let k = 0; k < line.length - 1; k += 3) {
      const on = lit(k);
      if (on <= 0) continue;
      g.globalAlpha = a * strength * on * sunNear(s, line[k][0], w);
      g.beginPath();
      g.moveTo(line[k][0], line[k][1]);
      for (let j = k + 1; j <= Math.min(line.length - 1, k + 3); j++)
        g.lineTo(line[j][0], line[j][1]);
      g.stroke();
    }
  }
  g.restore();
}

const band = (w: number, y0: number, y1: number): Pt[] => [
  [-w * 0.1, y0],
  [w * 1.1, y0],
  [w * 1.1, y1],
  [-w * 0.1, y1],
];

/** A natural skyline across the width: many octaves, the finer ones sharpened into crests. y grows
 *  downward; the highest peaks reach `top`, the lowest dips `top + amp`. */
export function skyline(w: number, top: number, amp: number, seed: number, n = 240): Pt[] {
  const r = rng(seed);
  // on a narrow screen the same mountains are shown, cropped, rather than squeezed into spikes
  const span = Math.max(w, 900);
  const oct = Array.from({ length: 7 }, (_, k) => ({
    a: 0.55 ** k,
    f: (1.6 * 2 ** k) / span,
    ph: r() * 100,
    ridged: k >= 2,
  }));
  const vals: number[] = [];
  for (let k = 0; k <= n; k++) {
    const x = -w * 0.05 + (k / n) * w * 1.1;
    let v = 0;
    for (const o of oct) {
      const sn =
        Math.sin(x * o.f * Math.PI * 2 + o.ph) * 0.6 + Math.sin(x * o.f * 4.7 + o.ph * 1.7) * 0.4;
      v += o.a * (o.ridged ? 0.3 - Math.abs(sn) * 0.8 : sn);
    }
    vals.push(v);
  }
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  return vals.map(
    (v, k) => [-w * 0.05 + (k / n) * w * 1.1, top + amp * (1 - (v - lo) / (hi - lo))] as Pt
  );
}

/** The river's middle line: from a far bend (t = 0, at `top`) it winds down toward the viewer. */
export const riverAt = (w: number, h: number, top: number, t: number) => ({
  x:
    w * (0.53 + 0.11 * Math.sin(t * 9 + 0.3) * (0.15 + t) + 0.03 * Math.sin(t * 23) * t - 0.05 * t),
  y: top + (h * 1.05 - top) * t * t,
  half: (0.5 + w * 0.024 * t * t) * (0.8 + 0.35 * Math.sin(t * 31 + 1)),
});

/* ---------------------------------------------------------------------- the view from orbit */

/** The curve of the Earth seen from orbit, looking down at it: space above, the thin line of air, the
 *  night side with lit cloud below (dark); or the high pale sky over a white world of cloud (light).
 *  The line sits at `limbAt` of the height. */
export function paintOrbit(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Sky,
  dark: boolean,
  limbAt: number
) {
  const r = rng(11);
  const limb = h * limbAt;
  const sky = g.createLinearGradient(0, 0, 0, limb);
  sky.addColorStop(0, s.space[0]);
  sky.addColorStop(1, s.space[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (dark) {
    for (let k = 0; k < (w * limb) / 6000; k++) {
      g.globalAlpha = 0.15 + r() * 0.5;
      g.fillStyle = r() < 0.2 ? "#cfd8ff" : "#ffffff";
      const sz = r() < 0.08 ? 1.6 : 0.9;
      g.fillRect(r() * w, r() * limb * 0.92, sz, sz);
    }
    g.globalAlpha = 1;
  }
  const R = Math.max(w, h) * 2.4;
  const cx = w * 0.45;
  const cy = limb + R;
  const edge = () => {
    g.beginPath();
    g.arc(cx, cy, R, Math.PI * 1.15, Math.PI * 1.85);
  };
  g.save();
  g.strokeStyle = s.limb;
  for (const [blur, width, alpha] of [
    [h * 0.04, h * 0.05, dark ? 0.22 : 0.3],
    [h * 0.014, h * 0.016, dark ? 0.42 : 0.45],
    [h * 0.004, h * 0.005, 0.8],
  ]) {
    g.filter = `blur(${blur}px)`;
    g.lineWidth = width;
    g.globalAlpha = alpha;
    edge();
    g.stroke();
  }
  g.restore();
  const earth = g.createLinearGradient(0, limb, 0, h);
  earth.addColorStop(0, mix(s.earth[0], s.space[1], dark ? 0.2 : 0.65));
  earth.addColorStop(0.3, s.earth[0]);
  earth.addColorStop(1, mix(s.earth[0], s.earth[1], dark ? 0.35 : 0.15));
  g.fillStyle = earth;
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.fill();
  // cloud fields on the Earth: thin and flattened near the edge, larger and rounder below
  for (let k = 0; k < 160; k++) {
    const t = r();
    const y = limb + (h - limb) * (0.01 + t * t);
    const x = w * (r() * 1.2 - 0.1);
    const rx = w * (0.02 + t * 0.12) * (0.5 + r());
    wash(g, blob(x, y, rx, rx * (0.02 + t * 0.08), 18), k % 4 === 0 ? s.earth[2] : s.earth[1], r, {
      layers: 6,
      alpha: dark ? 0.045 : 0.07,
      spread: 0.3,
      depth: 3,
    });
  }
  // the sun just below the edge, on its side: the dawn (or dusk) along the line of air
  const dawn = g.createRadialGradient(w * s.sunX, limb, 0, w * s.sunX, limb, w * 0.5);
  dawn.addColorStop(0, s.low[3]);
  dawn.addColorStop(1, clear(s.low[3]));
  g.save();
  g.globalAlpha = dark ? 0.32 : 0.45;
  g.globalCompositeOperation = dark ? "screen" : "source-over";
  g.fillStyle = dawn;
  g.translate(0, limb);
  g.scale(1, 0.35);
  g.translate(0, -limb);
  g.fillRect(0, limb - h / 0.35, w, (2 * h) / 0.35);
  g.restore();
  g.save();
  g.strokeStyle = s.limb;
  g.globalAlpha = dark ? 0.6 : 0.7;
  g.lineWidth = 1.2;
  g.filter = "blur(0.6px)";
  edge();
  g.stroke();
  g.restore();
  grain(g, dark ? 0.12 : 0.06);
}

/* -------------------------------------------------------------------------------- the skies */

/** The low sky over the valley: broad washes darker high up, the light along the horizon on the sun's
 *  side, and long streaks of high cloud lit from below. `hz` is the horizon, in pixels. */
export function paintSky(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Sky,
  hz: number,
  dark: boolean
) {
  const r = rng(20261205);
  const grad = g.createLinearGradient(0, 0, 0, hz);
  grad.addColorStop(0, s.low[0]);
  grad.addColorStop(0.42, s.low[1]);
  grad.addColorStop(0.74, s.low[2]);
  grad.addColorStop(1, s.low[3]);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  wash(g, band(w, -h * 0.1, hz * 0.55), s.low[0], r, { layers: 26, alpha: 0.04, spread: 0.06 });
  wash(g, band(w, hz * 0.55, hz * 0.97), s.low[2], r, { layers: 22, alpha: 0.04, spread: 0.08 });
  const sx = w * s.sunX;
  const halo = g.createRadialGradient(sx, hz, 0, sx, hz, Math.max(w, h) * 0.5);
  halo.addColorStop(0, s.low[3]);
  halo.addColorStop(1, clear(s.low[3]));
  g.globalAlpha = dark ? 0.6 : 0.8;
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  // the sun itself, just under the far ridges: a hot core and a long flat glow along the horizon
  g.save();
  g.translate(sx, hz * 0.9);
  g.scale(1, 0.3);
  const flat = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.55);
  flat.addColorStop(0, s.rim);
  flat.addColorStop(1, clear(s.rim));
  g.globalAlpha = dark ? 0.75 : 0.6;
  g.fillStyle = flat;
  g.fillRect(-w * 1.2, -h * 4, w * 2.4, h * 8);
  g.restore();
  const core = g.createRadialGradient(sx, hz * 0.92, 0, sx, hz * 0.92, Math.max(w, h) * 0.09);
  core.addColorStop(0, "#fff4dc");
  core.addColorStop(0.35, s.rim);
  core.addColorStop(1, clear(s.rim));
  g.globalAlpha = dark ? 0.85 : 0.7;
  g.fillStyle = core;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
  for (let k = 0; k < 9; k++) {
    const y = hz * (0.12 + r() * 0.72);
    const x = w * (r() * 1.2 - 0.1);
    // long and thin at any shape of screen: sized from the wider of the width and most of the height
    const rx = Math.max(w, h * 0.9) * (0.12 + r() * 0.22);
    const ry = rx * (0.03 + r() * 0.035);
    const near = Math.abs(x / w - s.sunX) < 0.35;
    wash(g, blob(x, y, rx, ry, 16, 0.6), near ? s.cloudBase : mix(s.low[1], s.cloudBase, 0.5), r, {
      layers: 12,
      alpha: 0.05,
      spread: 0.12,
      depth: 3,
    });
  }
  g.fillStyle = s.low[3];
  g.fillRect(0, hz, w, h - hz);
  grain(g, dark ? 0.08 : 0.05);
}

/** A sea of cloud seen from above at an angle: billows that grow toward the bottom of the picture, lit
 *  on the sun's side, shaded below. Above `hz` (pixels), the high sky with the sun's glow. */
export function paintCloudSea(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Sky,
  hz: number,
  dark: boolean
) {
  const r = rng(404);
  const sky = g.createLinearGradient(0, 0, 0, hz);
  sky.addColorStop(0, s.high[0]);
  sky.addColorStop(1, s.high[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, hz + 2);
  const glow = g.createRadialGradient(w * s.sunX, hz, 0, w * s.sunX, hz, w * 0.6);
  glow.addColorStop(0, s.low[3]);
  glow.addColorStop(1, clear(s.low[3]));
  g.globalAlpha = dark ? 0.35 : 0.6;
  g.fillStyle = glow;
  g.fillRect(0, 0, w, hz + 2);
  g.globalAlpha = 1;
  g.fillStyle = s.cloudShade;
  g.fillRect(0, hz, w, h - hz);
  // the billows go on a side canvas first, so the whole sea can be softened once: no hard edges, and the
  // far rows melt into haze as they should
  const off = document.createElement("canvas");
  off.width = g.canvas.width;
  off.height = g.canvas.height;
  const o = off.getContext("2d")!;
  o.setTransform(g.getTransform());
  wash(o, band(w, hz - 2, hz + (h - hz) * 0.12), s.cloudLit, r, {
    layers: 14,
    alpha: 0.06,
    spread: 0.06,
  });
  const toSun = s.sunX < 0.5 ? -1 : 1;
  for (let y = hz + 3; y < h * 1.05; ) {
    const t = (y - hz) / (h - hz);
    const size = w * (0.016 + t * t * 0.13);
    // long, low billows: much wider than tall, more so far away, with gaps of shade between rows
    for (let x = -size * 2 + r() * size; x < w + size * 2; ) {
      const rx = size * (1.4 + r() * 2.6);
      const ry = rx * (0.08 + t * 0.1) * (0.8 + r() * 0.5);
      const cy = y + (r() - 0.5) * ry * 0.8;
      wash(o, blob(x, cy + ry * 0.7, rx * 1.02, ry * 0.8), s.cloudShade, r, {
        layers: 3,
        alpha: 0.16,
        spread: 0.12,
        depth: 3,
      });
      wash(o, blob(x + toSun * rx * 0.08, cy, rx, ry, 18, 1.6), s.cloudLit, r, {
        layers: 6,
        alpha: 0.09,
        spread: 0.14,
        depth: 3,
      });
      if (r() < 0.45)
        wash(o, blob(x + toSun * rx * 0.3, cy - ry * 0.3, rx * 0.45, ry * 0.45), s.sunFace, r, {
          layers: 3,
          alpha: dark ? 0.08 : 0.06,
          spread: 0.2,
          depth: 3,
        });
      x += rx * (1.05 + r() * 0.8);
    }
    y += size * (0.3 + t * 0.18);
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.filter = `blur(${Math.max(1, off.width / 900).toFixed(1)}px)`;
  g.drawImage(off, 0, 0);
  g.restore();
  off.width = off.height = 0;
  grain(g, dark ? 0.08 : 0.05);
}

/** Loose clouds overhead, seen from just below: a few long washes, their sun side lit. */
export function paintCloudsOver(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Sky,
  seed: number
) {
  const r = rng(seed);
  const toSun = s.sunX < 0.5 ? -1 : 1;
  for (let k = 0; k < 6; k++) {
    const x = w * (0.05 + r() * 0.9);
    const y = h * (0.12 + r() * 0.6);
    const rx = Math.max(w, h * 2) * (0.1 + r() * 0.16);
    const ry = rx * (0.1 + r() * 0.08);
    wash(g, blob(x, y, rx, ry, 18, 1.8), s.cloudBase, r, {
      layers: 12,
      alpha: 0.032,
      spread: 0.16,
      depth: 4,
    });
    wash(g, blob(x + rx * 0.25 * toSun, y + ry * 0.4, rx * 0.5, ry * 0.4), s.sunFace, r, {
      layers: 6,
      alpha: 0.04,
      spread: 0.18,
      depth: 3,
    });
    // the belly of the cloud catching the low sun from below, more the nearer it is to the sun
    wash(g, blob(x + rx * 0.2 * toSun, y + ry * 0.55, rx * 0.7, ry * 0.3, 14), s.rim, r, {
      layers: 7,
      alpha: 0.08 * sunNear(s, x, w),
      spread: 0.2,
      depth: 3,
    });
  }
}

/* ------------------------------------------------------------------------------- the valley */

/** One ridge, far (i = 0) to near (i = 3): its skyline, folds, the low sun on its faces, woods along its
 *  foot and haze settling into its body. Coordinates are the canvas's own pixels. */
export function paintRidge(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Sky,
  i: number,
  top: number,
  amp: number,
  vee: number
) {
  const r = rng(300 + i * 17);
  const haze = [0.58, 0.42, 0.25, 0.1][i] ?? 0;
  const col = (c: string) => mix(c, mix2(s.low[2], s.low[1]), haze);
  let line = skyline(w, top, amp, 300 + i * 31);
  const crest = line;
  if (vee > 0) {
    // the ridge parts in the middle, a little or (vee = 1) right down, so the valley floor shows
    line = line.map(([x, y]) => {
      const u = (x - w * 0.52) / (w * 0.42);
      const rise = Math.min(1, Math.abs(u)) ** 1.5;
      return [x, y + vee * (1 - rise) * (vee >= 1 ? h : amp * 1.2)] as Pt;
    });
  }
  const body: Pt[] = [...line, [w * 1.1, h * 1.05], [-w * 0.1, h * 1.05]];
  wash(g, body, col(s.ridges[i]), r, {
    layers: 22 + i * 3,
    alpha: 0.07 + i * 0.014,
    spread: 0.008,
    depth: 4,
  });
  g.save();
  g.globalCompositeOperation = "source-atop";
  for (let f = 0; f < 3; f++) {
    const sub = skyline(w, top + amp * (0.5 + f * 0.4), amp * 0.9, 900 + i * 7 + f, 120);
    sub.push([w * 1.1, h * 1.05], [-w * 0.1, h * 1.05]);
    wash(g, sub, col(f % 2 ? s.ridges[Math.min(4, i + 1)] : s.ridges[Math.max(0, i - 1)]), r, {
      layers: 8,
      alpha: 0.05,
      spread: 0.012,
      depth: 3,
    });
  }
  const toSun = s.sunX < 0.5 ? -1 : 1;
  for (let k = 2; k < line.length - 4; k += 2) {
    const [x, y] = line[k];
    const [x2, y2] = line[k + 2];
    if ((y - y2) * toSun <= 0 || r() < 0.6) continue;
    const drop = amp * (0.3 + r() * 0.5);
    const face: Pt[] = [
      [x, y],
      [x2, y2],
      [x2 + toSun * amp * 0.3, y2 + drop],
      [x + toSun * amp * 0.25, y + drop * 0.8],
    ];
    wash(g, face, s.sunFace, r, { layers: 3, alpha: 0.04, spread: 0.2, depth: 2 });
  }
  const side = g.createLinearGradient(w * s.sunX, 0, w * (1 - s.sunX), 0);
  side.addColorStop(0, s.sunFace);
  side.addColorStop(0.6, clear(s.sunFace));
  g.globalAlpha = 0.14;
  g.fillStyle = side;
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
  if (i >= 2) {
    const foot = top + amp * 1.25;
    for (let x = -10; x < w + 10; x += 3 + r() * 5) {
      const th = h * (0.008 + r() * 0.016) * (i - 1);
      wash(g, blob(x, foot - th * 0.3, 3 + r() * 4, th), col(s.forest), r, {
        layers: 2,
        alpha: 0.16,
        spread: 0.25,
        depth: 2,
      });
    }
  }
  const fade = g.createLinearGradient(0, top + amp * 0.3, 0, top + amp * 2.2);
  fade.addColorStop(0, clear(s.floorHaze));
  fade.addColorStop(1, s.floorHaze);
  g.fillStyle = fade;
  g.fillRect(0, 0, w, h);
  // last, so nothing paints over it: the sun behind the ridge lighting its edge
  // only where the crest stands against the sky: where the ridge parts and drops into the valley, its
  // edge is in front of farther land and catches no light from behind
  rimLight(
    g,
    line,
    w,
    s,
    Math.max(1.2, h / 700) * (1 + i * 0.3),
    [1, 0.9, 0.75, 0.6][i] ?? 0.6,
    (k) => 1 - Math.min(1, (line[k][1] - crest[k][1]) / (amp * 0.25))
  );
  g.restore();
  grain(g, 0.09);
}

/** The valley floor: meadow running away, groves flattened by distance, and the river winding toward
 *  the viewer from a far bend. `top` is where the floor meets the far ridges. */
export function paintFloor(g: CanvasRenderingContext2D, w: number, h: number, s: Sky, top: number) {
  const r = rng(616);
  wash(g, band(w, top, h * 1.05), s.meadow, r, {
    layers: 14,
    alpha: 0.12,
    spread: 0.004,
    depth: 3,
  });
  g.save();
  g.globalCompositeOperation = "source-atop";
  // long soft fields, lighter and darker, flattened by distance
  for (let k = 0; k < 60; k++) {
    const t = r();
    const y = top + (h - top) * t * t;
    const sz = w * (0.03 + t * 0.15);
    wash(
      g,
      blob(w * r(), y, sz * (1.5 + r()), sz * (0.05 + t * 0.08), 16),
      r() < 0.5 ? s.sunFace : s.forest,
      r,
      {
        layers: 4,
        alpha: 0.05,
        spread: 0.25,
        depth: 3,
      }
    );
  }
  // groves: clusters of small crowns, more of them toward the sides
  for (let k = 0; k < 70; k++) {
    const t = Math.sqrt(r());
    const y = top + (h - top) * t * t;
    const side = r() < 0.5 ? r() * 0.4 : 0.6 + r() * 0.4;
    const cx = w * side;
    const n = 6 + Math.floor(r() * 14);
    const cr = 1 + t * t * w * 0.006;
    for (let c = 0; c < n; c++) {
      wash(
        g,
        blob(
          cx + (r() - 0.5) * cr * 9,
          y + (r() - 0.5) * cr * 2,
          cr * (0.8 + r()),
          cr * (0.6 + r() * 0.5),
          10
        ),
        s.forest,
        r,
        {
          layers: 2,
          alpha: 0.2,
          spread: 0.25,
          depth: 2,
        }
      );
    }
  }
  const fade = g.createLinearGradient(0, top, 0, top + (h - top) * 0.45);
  fade.addColorStop(0, s.floorHaze);
  fade.addColorStop(1, clear(s.floorHaze));
  g.fillStyle = fade;
  g.fillRect(0, top, w, h - top);
  // first light lying along the far edge of the floor, warmest on the sun's side
  g.save();
  g.translate(w * s.sunX, top);
  g.scale(1, 0.32);
  const dawn = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.75);
  dawn.addColorStop(0, s.rim);
  dawn.addColorStop(1, clear(s.rim));
  g.globalAlpha = 0.6;
  g.fillStyle = dawn;
  g.fillRect(-w * 1.5, 0, w * 3, (h - top) * 5);
  g.restore();
  g.restore();
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let k = 0; k <= 80; k++) {
    const p = riverAt(w, h, top, k / 80);
    left.push([p.x - p.half, p.y]);
    right.push([p.x + p.half, p.y]);
  }
  const water: Pt[] = [...left, ...right.reverse()];
  wash(g, water, s.river, r, {
    layers: 7,
    alpha: 0.07,
    spread: 0.004,
    depth: 3,
  });
  // the far reach mirrors the bright horizon, the near reach the bluer sky overhead
  g.save();
  g.beginPath();
  water.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.clip();
  const sheen = g.createLinearGradient(0, top, 0, top + (h - top) * 0.7);
  sheen.addColorStop(0, s.rim);
  sheen.addColorStop(1, clear(s.rim));
  g.globalAlpha = 0.7;
  g.fillStyle = sheen;
  g.fillRect(0, top, w, h - top);
  g.restore();
  // trees along the banks break the line here and there
  for (let k = 0; k < 40; k++) {
    const t = 0.1 + r() * 0.85;
    const p = riverAt(w, h, top, t);
    const cr = 1 + t * t * w * 0.007;
    const off = (r() < 0.5 ? -1 : 1) * p.half * (0.6 + r() * 1.2);
    wash(g, blob(p.x + off, p.y, cr * (1 + r() * 2), cr * 0.8, 10), s.forest, r, {
      layers: 2,
      alpha: 0.22,
      spread: 0.25,
      depth: 2,
    });
  }
  grain(g, 0.08);
}

/** Specks of the low sun on the river; two of these trade places slowly so the water shimmers. */
export function paintGlints(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Sky,
  top: number,
  seed: number
) {
  const r = rng(seed);
  g.fillStyle = s.glint;
  for (let k = 0; k < 220; k++) {
    const t = Math.pow(r(), 0.8) * 0.85;
    const p = riverAt(w, h, top, t);
    const len = 1 + t * t * 12 * r();
    g.globalAlpha = 0.3 + r() * 0.6;
    g.fillRect(p.x + (r() - 0.5) * p.half * 1.3 - len / 2, p.y, len, Math.max(1, t * 2));
  }
  g.globalAlpha = 1;
}

/** Low wooded hills close by on both sides, dark against what lies beyond, open in the middle where
 *  the river comes through. Their tops at the sides reach `top`. */
export function paintHills(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Sky,
  top: number,
  amp: number
) {
  const r = rng(71);
  const dark = mix(s.ridges[4], s.forest, 0.45);
  const line = skyline(w, top, amp * 0.3, 77).map(([x, y]) => {
    const u = (x / w - 0.52) / 0.5;
    const rise = Math.pow(Math.min(1, Math.abs(u)), 1.6);
    return [x, y + amp * (1 - rise) * 1.25] as Pt;
  });
  const body: Pt[] = [...line, [w * 1.1, h * 1.05], [-w * 0.1, h * 1.05]];
  wash(g, body, dark, r, { layers: 24, alpha: 0.12, spread: 0.006, depth: 4 });
  g.save();
  g.globalCompositeOperation = "source-atop";
  rimLight(
    g,
    line,
    w,
    s,
    Math.max(1, h / 500) * 1.6,
    0.45,
    (k) => 1 - Math.min(1, (line[k][1] - top) / (amp * 0.5))
  );
  g.restore();
  const toSun = s.sunX < 0.5 ? -1 : 1;
  const scale = Math.max(0.6, h / 1100);
  for (let k = 0; k < line.length; k++) {
    const [x, y] = line[k];
    for (let j = 0; j < 3; j++) {
      const rad = (3 + r() * 6) * scale;
      const cx = x + (r() - 0.5) * 8;
      const cy = y - rad * (0.2 + r() * 0.6) + j * rad;
      wash(g, blob(cx, cy, rad, rad * 1.2), dark, r, {
        layers: 2,
        alpha: 0.4,
        spread: 0.2,
        depth: 2,
      });
      if (r() < 0.3) {
        wash(g, blob(cx + toSun * rad * 0.4, cy - rad * 0.3, rad * 0.5, rad * 0.5), s.rim, r, {
          layers: 2,
          alpha: 0.1 * sunNear(s, cx, w),
          spread: 0.2,
          depth: 2,
        });
      }
    }
  }
  grain(g, 0.1);
}

/** A band of mist lying low between ridges: soft all round, see-through. */
export function paintMist(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: Sky,
  seed: number,
  dark: boolean
) {
  const r = rng(seed);
  g.save();
  g.fillStyle = s.mist;
  g.filter = `blur(${Math.max(3, h * 0.14)}px)`;
  for (let k = 0; k < 8; k++) {
    g.globalAlpha = (dark ? 0.2 : 0.24) + r() * 0.12;
    g.beginPath();
    g.ellipse(
      w * (r() * 1.2 - 0.1),
      h * (0.45 + r() * 0.12),
      w * (0.12 + r() * 0.25),
      h * (0.1 + r() * 0.1),
      0,
      0,
      Math.PI * 2
    );
    g.fill();
  }
  // lit from the sun's side, as mist at first light is
  g.filter = "none";
  g.globalCompositeOperation = "source-atop";
  const warm = g.createLinearGradient(0, 0, w, 0);
  for (let k = 0; k <= 6; k++) {
    const x = k / 6;
    warm.addColorStop(
      x,
      s.rim.replace(
        /^#(..)(..)(..)$/,
        (_, a, b, c) =>
          `rgba(${parseInt(a, 16)},${parseInt(b, 16)},${parseInt(c, 16)},${(dark ? 0.5 : 0.3) * sunNear(s, x * w, w)})`
      )
    );
  }
  g.globalAlpha = 1;
  g.fillStyle = warm;
  g.fillRect(0, 0, w, h);
  g.restore();
}
