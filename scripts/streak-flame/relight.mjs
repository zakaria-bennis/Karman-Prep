// The free day's fire (src/app/dashboard/student/_portal/flame/FreeDay.tsx): the ember blown back into a flame, worked
// out in 3D like the streak's own flame (sim.js), in one take that ends in a loop. It writes sheets of pictures, the
// coal at four heats for the time before it catches, and where everything stands in them (relight.json).
//   node scripts/streak-flame/relight.mjs        about a minute, on a Mac or PC with a graphics chip
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
import {
  CATCHES,
  breathAt,
  fuelAt,
  glowAt,
} from "../../src/app/dashboard/student/_portal/flame/freeDayTime.ts";
const here = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const OUT = "public/images/streak";
mkdirSync(OUT, { recursive: true });
const RATE = 200,
  FPS = 25,
  RISE = 45,
  LOOP = 50,
  OVER = 14,
  FROM = 2.6,
  HEATS = [0.62, 0.86, 1.1, 1.34],
  COLUMNS = 8,
  ROWS = 4;
const burn = {
  rate: RATE,
  fps: FPS,
  warm: 0,
  loop: 90,
  seed: 3,
  y0: 50,
  wide: 1.35,
  st: 0.2,
  light: 0.5,
  vort: 6,
  stir: 170,
  push: 40,
  buoy: 1250,
  glow: 1,
  gas: 1,
  r: 28,
  coal: 27,
  decay: 2.75,
};
const lead = Math.round((CATCHES - FROM) * FPS),
  frames = lead + RISE + LOOP + OVER;
const story = Array.from({ length: (frames * RATE) / FPS }, (_, i) => {
  const t = FROM + i / RATE;
  return { glow: glowAt(t), fuel: fuelAt(t), breath: breathAt(t) };
});
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu"],
});
const p = await b.newPage();
p.on("console", (m) => console.log(m.text().slice(0, 600)));
await p.route("https://flame.test/", (r) =>
  r.fulfill({ contentType: "text/html", body: "<title>flame</title>" })
);
await p.goto("https://flame.test/");
await p.evaluate(here("sim.js"));
await p.evaluate(here("color.js"));
const { W, H, shots } = await p.evaluate(
  async ([o, heats, lead, RISE, LOOP, OVER]) => {
    const out = [];
    let size;
    for (const heat of heats) {
      const still = { ...o, gas: 0, frames: 1, story: [{ glow: heat, fuel: 0, breath: 0 }] };
      const { W, H, frames } = await flame(still);
      size = { W, H };
      out.push(toBase64(color(frames[0], W, H, o)));
    }
    const { W, H, frames } = await flame(o);
    const take = frames.slice(lead);
    // the loop's first pictures are blended out of the ones after its last, so its end meets its start
    for (let i = 0; i < OVER; i++) {
      const k = i / OVER,
        s = k * k * (3 - 2 * k),
        a = take[RISE + i],
        z = take[RISE + LOOP + i];
      take[RISE + LOOP + i] = a.map((v, j) => z[j] * (1 - s) + v * s);
    }
    const story = [
      ...take.slice(0, RISE + OVER),
      ...take.slice(RISE + OVER, RISE + LOOP),
      ...take.slice(RISE + LOOP, RISE + LOOP + OVER),
    ];
    for (const f of story) out.push(toBase64(color(f, W, H, o)));
    return { ...size, shots: out };
  },
  [{ ...burn, frames, story }, HEATS, lead, RISE, LOOP, OVER]
);
await b.close();
const all = shots.map((s) => Buffer.from(s, "base64"));
let [t, foot] = [H, 0];
for (const f of all)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (f[(y * W + x) * 4 + 3] > 24) t = Math.min(t, y);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) if (all[0][(y * W + x) * 4 + 3] > 110) foot = Math.max(foot, y + 1);
t = Math.max(0, t - 4);
const h = Math.min(H, foot + 8) - t;
const cell = (i) =>
  sharp(all[i], { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: 0, top: t, width: W, height: h })
    .png()
    .toBuffer();
const cells = await Promise.all(all.map((_, i) => cell(i)));
const per = COLUMNS * ROWS,
  sheets = Math.ceil(cells.length / per);
let bytes = 0;
for (let s = 0; s < sheets; s++) {
  const some = cells.slice(s * per, (s + 1) * per);
  const info = await sharp({
    create: {
      width: W * COLUMNS,
      height: h * Math.ceil(some.length / COLUMNS),
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(
      some.map((input, i) => ({ input, left: (i % COLUMNS) * W, top: Math.floor(i / COLUMNS) * h }))
    )
    .webp({ quality: 52, alphaQuality: 60, effort: 6, smartSubsample: true })
    .toFile(`${OUT}/relight-${s + 1}.webp`);
  bytes += info.size;
}
writeFileSync(
  "src/app/dashboard/student/_portal/flame/relight.json",
  `${JSON.stringify({ sheets, columns: COLUMNS, rows: ROWS, width: W, height: h, foot: foot - t, fps: FPS, heats: HEATS, rise: RISE + OVER, pictures: cells.length - HEATS.length }, null, 2)}\n`
);
console.log(
  cells.length,
  "pictures",
  `${W}x${h}`,
  sheets,
  "sheets",
  Math.round(bytes / 1024),
  "KB"
);
