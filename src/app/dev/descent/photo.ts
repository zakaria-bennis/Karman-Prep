// The photo look of the descent: real open-licence photographs instead of paint (sources and licences in
// public/dev/descent/SOURCES.md). The Earth from orbit is a NASA photo from the space station; the sea of
// cloud is a real dawn (dark) or morning (light) sea of cloud; the valley is one real photo of the Blue
// Ridge cut along each ridge's skyline (the lines come from scripts/dev/descent-photos.mjs), so its
// ridges can slide apart as the camera comes down. Dark mode is the same photo taken down to blue hour.
// Dev only.
import sunriseData from "../../../../public/dev/descent/valley-sunrise.json";
import sunsetData from "../../../../public/dev/descent/valley-sunset.json";
import { limbY, upperLayers, type Ctx, type Layer } from "./layers";
import * as P from "./paint";

interface Cut {
  aspect: number;
  top: string;
  haze: string[];
  lines: number[][];
}

const images = new Map<string, Promise<HTMLImageElement>>();
function load(src: string) {
  let p = images.get(src);
  if (!p) {
    p = new Promise<HTMLImageElement>((done, fail) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () =>
        img.decode().then(
          () => done(img),
          () => done(img)
        );
      img.onerror = fail;
      img.src = src;
    });
    images.set(src, p);
  }
  return p;
}

/** Dark mode: the picture multiplied down to blue hour. Light mode: lifted into a pale morning haze
 *  ("screen"), so dark words can sit on it. */
function grade(g: CanvasRenderingContext2D, w: number, h: number, color: string, lift = false) {
  g.save();
  g.globalCompositeOperation = lift ? "screen" : "multiply";
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** Dark mode for the valley: the photo taken down toward blue hour, but graded by height instead of
 *  flat, so the sky keeps its first light near the horizon and the near woods stay navy, not black;
 *  then the low sun's glow laid along the horizon on its side. */
function dawnGrade(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  hz: number,
  sunX: number,
  rim: string,
  glowBelow: number[] | null
) {
  g.save();
  g.globalCompositeOperation = "multiply";
  const down = g.createLinearGradient(0, 0, 0, h);
  const at = (y: number) => Math.min(1, Math.max(0, y / h));
  down.addColorStop(0, "#6a6c9e");
  down.addColorStop(at(hz * 0.7), "#a191b8");
  down.addColorStop(at(hz), "#d8ae9e");
  down.addColorStop(at(hz + (h - hz) * 0.3), "#8290c8");
  down.addColorStop(1, "#7482bc");
  g.fillStyle = down;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = "screen";
  g.fillStyle = "#18213f";
  g.fillRect(0, 0, w, h);
  if (!glowBelow) return g.restore();
  // the sky only: the sun is behind the hills, so its glow never sits on them
  const n = glowBelow.length;
  g.beginPath();
  g.moveTo(glowBelow[0], -1);
  for (let j = 0; j < n; j += 2) g.lineTo(glowBelow[j], glowBelow[j + 1]);
  g.lineTo(glowBelow[n - 2], -1);
  g.closePath();
  g.clip();
  g.translate(w * sunX, hz);
  g.scale(1, 0.32);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, w * 0.5);
  glow.addColorStop(0, rim);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = 0.45;
  g.fillStyle = glow;
  g.fillRect(-w, -h * 4, w * 2, h * 8);
  g.restore();
}

/** Where a photo sits so it covers the screen: its size, and its left and top in screen pixels. */
function cover(iw: number, ih: number, W: number, H: number, focusX: number, top: number) {
  const s = Math.max(W / iw, H / ih);
  const dw = iw * s;
  const dh = ih * s;
  return { dw, dh, dx: (W - dw) * focusX, dy: top === -1 ? H - dh : top };
}

/** Draws the photo over [0, h) of a layer canvas, then carries its last row down to the bottom. */
function drawStretched(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  h: number,
  flip: boolean
) {
  g.save();
  if (flip) {
    g.translate(dx * 2 + dw, 0);
    g.scale(-1, 1);
  }
  g.drawImage(img, dx, dy, dw, dh);
  if (dy + dh < h) {
    g.drawImage(
      img,
      0,
      img.naturalHeight - 2,
      img.naturalWidth,
      2,
      dx,
      dy + dh - 1,
      dw,
      h - (dy + dh) + 1
    );
  }
  g.restore();
}

export function photoLayers(c: Ctx): Layer[] {
  const { W, H, sky, dark } = c;
  const sunset = sky.sunX > 0.5;
  const cut = (sunset ? sunsetData : sunriseData) as Cut;
  const src = `/dev/descent/${sunset ? "valley-sunset" : "valley-sunrise"}.jpg`;
  const tint = "#8293ab";
  const below = (k: number) => H * (1 + 0.36 * (0.3 + 0.7 * k) + 0.02);
  const focusX = sunset ? 0.55 : 0.5;

  const upper = upperLayers(c);
  // orbit: the NASA photo in dark mode (the sun rising on its left; mirrored for sunset). In light mode
  // a real photo from that height shows black space, so the light upper air stays painted.
  if (dark) {
    upper[0] = {
      ...upper[0],
      paint: async (g, w, h) => {
        const img = await load("/dev/backdrops/earth-limb-2400.jpg");
        g.fillStyle = "#020306";
        g.fillRect(0, 0, w, h);
        // sized so its bright line of air stays thin (a few times the menu bar's height away from the
        // headline); the photo's edge of the Earth sits at 37% of its height
        const s = Math.max(w / img.naturalWidth, (H * 0.75) / img.naturalHeight);
        const dw = img.naturalWidth * s;
        const f = { dw, dh: img.naturalHeight * s, dx: (w - dw) * (sunset ? 0.7 : 0.3) };
        const dy = limbY(c) - f.dh * 0.37;
        drawStretched(g, img, f.dx, dy, f.dw, f.dh, h, sunset);
      },
    };
  }
  upper[1] = {
    ...upper[1],
    paint: async (g, w, h) => {
      const img = await load(`/dev/descent/${dark ? "sea-dawn" : "sea-day"}.jpg`);
      const f = cover(img.naturalWidth, img.naturalHeight, w, h, 0.5, 0);
      drawStretched(g, img, f.dx, 0, f.dw, f.dh, h, sunset);
      grade(g, w, h, dark ? "#b3bbe2" : "#3a4250", !dark);
    },
  };

  // the valley: the sky and farthest ridge (k 0), then each nearer ridge, cut out along its skyline
  const n = cut.lines.length;
  const ks = [0, ...cut.lines.map((_, i) => 0.2 + (0.8 * (i + 1)) / n)];
  const ridgeLayer = (i: number): Layer => {
    const k = ks[i];
    return {
      scene: "valley",
      k,
      top: 0,
      height: below(k),
      res: 1,
      paint: async (g, w, h) => {
        const img = await load(src);
        const f = cover(img.naturalWidth, img.naturalHeight, W, H, focusX, -1);
        const at = (line: number[], j: number) => {
          const u = j / (line.length - 1);
          return { x: sunset ? f.dx + (1 - u) * f.dw : f.dx + u * f.dw, y: f.dy + line[j] * f.dh };
        };
        g.save();
        if (i > 0) {
          // keep only what lies below this ridge's skyline
          const line = cut.lines[i - 1];
          g.beginPath();
          g.moveTo(at(line, 0).x, h);
          for (let j = 0; j < line.length; j++) {
            const p = at(line, j);
            g.lineTo(p.x, p.y);
          }
          g.lineTo(at(line, line.length - 1).x, h);
          g.closePath();
          g.clip();
        } else {
          // the sky carries on above the photo's top edge
          g.fillStyle = cut.top;
          g.fillRect(0, 0, w, Math.max(0, f.dy) + 2);
        }
        drawStretched(g, img, f.dx, f.dy, f.dw, f.dh, h, sunset);
        // behind the next ridge, what lies just above its skyline carried straight down, column by
        // column, for when the two slide apart. It starts a little above the line, so no sliver of the
        // nearer ridge's top is left behind here.
        const next = cut.lines[i];
        if (next) {
          const lift = 0.012;
          g.save();
          g.beginPath();
          g.moveTo(at(next, 0).x, h);
          for (let j = 0; j < next.length; j++) {
            const p = at(next, j);
            g.lineTo(p.x, p.y - f.dh * lift);
          }
          g.lineTo(at(next, next.length - 1).x, h);
          g.closePath();
          g.clip();
          if (sunset) {
            g.translate(f.dx * 2 + f.dw, 0);
            g.scale(-1, 1);
          }
          const iw = img.naturalWidth;
          const ih = img.naturalHeight;
          const n2 = next.length;
          // one colour per column from a short band above the line, softened across neighbours so a
          // single tree or speck does not become a streak
          const row = document.createElement("canvas");
          row.width = n2;
          row.height = 1;
          const rc = row.getContext("2d", { willReadFrequently: true })!;
          for (let j = 0; j < n2; j++) {
            const v0 = Math.max(0, next[j] - lift * 2.2);
            rc.drawImage(img, (j / n2) * iw, v0 * ih, iw / n2, lift * ih, j, 0, 1, 1);
          }
          const px = rc.getImageData(0, 0, n2, 1);
          const d = px.data;
          for (let pass = 0; pass < 3; pass++) {
            const src2 = Uint8ClampedArray.from(d);
            const R = 6;
            for (let j = 0; j < n2; j++) {
              for (let ch = 0; ch < 3; ch++) {
                let sum = 0;
                for (let q = -R; q <= R; q++)
                  sum += src2[Math.min(n2 - 1, Math.max(0, j + q)) * 4 + ch];
                d[j * 4 + ch] = sum / (2 * R + 1);
              }
              d[j * 4 + 3] = 255;
            }
          }
          rc.putImageData(px, 0, 0);
          for (let j = 0; j < n2; j++) {
            const y0 = f.dy + Math.max(0, next[j] - lift * 1.6) * f.dh;
            g.drawImage(row, j, 0, 1, 1, f.dx + (j / n2) * f.dw, y0, (f.dw / n2) * 1.5, h - y0);
          }
          row.width = row.height = 0;
          g.restore();
        }
        if (dark) {
          const crest = f.dy + Math.min(...cut.lines[0]) * f.dh;
          const sky0 =
            i === 0 ? cut.lines[0].flatMap((_, j) => Object.values(at(cut.lines[0], j))) : null;
          dawnGrade(g, w, h, crest + f.dh * 0.06, sky.sunX, sky.rim, sky0);
        } else grade(g, w, h, tint, true);
        g.restore();
      },
    };
  };

  // mist lies in the hollow in front of each of the far ridges, drifting slowly (the same life as the
  // painted look); in the photo's own colours
  const mist = (i: number, k: number, seed: number): Layer => {
    const line = cut.lines[i];
    const f = cover(cut.aspect, 1, W, H, focusX, -1);
    const mid = line[Math.round(line.length * 0.5)];
    const y = Math.min(H * 0.95, f.dy + mid * f.dh + H * 0.03);
    return {
      scene: "valley",
      k,
      top: y - H * 0.05,
      height: H * 0.1,
      left: -W * 0.15,
      width: W * 1.3,
      res: 0.5,
      life: "ds-mist",
      paint: (g, w, h) =>
        P.paintMist(
          g,
          w,
          h,
          { ...sky, mist: P.mixHex(cut.haze[i], dark ? "#8e9cc8" : "#ffffff", 0.55) },
          seed,
          dark
        ),
    };
  };

  const layers: Layer[] = [...upper, ridgeLayer(0)];
  for (let i = 1; i <= n; i++) {
    if (i <= 2) layers.push(mist(i - 1, (ks[i - 1] + ks[i]) / 2, 40 + i));
    layers.push(ridgeLayer(i));
  }
  return layers;
}
