// The streak's flame (src/app/dashboard/student/_portal/flame): burning gas worked out in 3D (sim.js), seen as a camera sees it (color.js), and
// recorded as one seamless loop a size (stages.mjs). It needs a Mac or PC with a graphics chip; it takes about a minute.
//   node scripts/streak-flame/bake.mjs public/images/streak [ember,small,middle,large,roar] [big]
// big: the same five for the streak's own section on Progress, drawn afresh at twice the sharpness (big-roar.webp ...)
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
import { BIG, STAGES } from "./stages.mjs";
const here = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const [out, only, big] = process.argv.slice(2),
  sharp2 = big ? 2 : 1;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--ignore-gpu-blocklist", "--enable-unsafe-webgpu"],
});
const p = await b.newPage();
p.on("console", (m) => console.log(m.text().slice(0, 600))); // the graphics chip is only open to a secure page
await p.route("https://flame.test/", (r) =>
  r.fulfill({ contentType: "text/html", body: "<title>flame</title>" })
);
await p.goto("https://flame.test/");
await p.evaluate(here("sim.js"));
await p.evaluate(here("color.js"));
for (const [stage, plain] of Object.entries(STAGES)) {
  if (only && !only.split(",").includes(stage)) continue;
  const o = { ...plain, sharp: 2 * sharp2 },
    name = big ? `big-${stage}` : stage;
  const t0 = Date.now(),
    over = 14;
  const { W, H, shots } = await p.evaluate(
    async ([o, over]) => {
      const { W, H, frames } = await flame({ ...o, frames: o.loop + (o.gas ? over : 0) });
      if (o.gas)
        for (let i = 0; i < over; i++) {
          const k = i / over,
            s = k * k * (3 - 2 * k),
            a = frames[i],
            z = frames[o.loop + i];
          for (let j = 0; j < W * H * 4; j++) a[j] = z[j] * (1 - s) + a[j] * s;
        }
      return { W, H, shots: frames.slice(0, o.loop).map((f) => toBase64(color(f, W, H, o))) };
    },
    [o, over]
  );
  const all = shots.map((s) => Buffer.from(s, "base64"));
  let [l, t, r, bt] = [W, H, 0, 0];
  for (const f of all)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (f[(y * W + x) * 4 + 3] > 24) {
          l = Math.min(l, x);
          r = Math.max(r, x);
          t = Math.min(t, y);
          bt = Math.max(bt, y);
        }
  // centred on the coal, so nothing jumps sideways from one size to the next
  const pad = 5 * sharp2,
    half = Math.min(W / 2, Math.max(W / 2 - l, r - W / 2) + pad);
  l = Math.round(W / 2 - half);
  r = Math.round(W / 2 + half);
  t = Math.max(0, t - 6 * sharp2);
  bt = Math.min(H, bt + 4 * sharp2);
  const w = r - l,
    h = bt - t,
    hh = Math.round((big ? BIG[stage] : o.high * 2.5) / 2) * 2,
    ww = Math.round((hh * w) / h);
  // nothing is cut in a straight line at the picture edge
  for (const f of all)
    for (let y = t; y < bt; y++)
      for (let x = l; x < r; x++) {
        const e = Math.min(
            1,
            (x - l) / (5 * sharp2),
            (r - 1 - x) / (5 * sharp2),
            (y - t) / (8 * sharp2)
          ),
          a = (y * W + x) * 4 + 3;
        if (f[a] < 120) f[a] *= e;
      }
  const small = await Promise.all(
    all.map((f) =>
      sharp(f, { raw: { width: W, height: H, channels: 4 } })
        .extract({ left: l, top: t, width: w, height: h })
        .resize(ww, hh, { kernel: "lanczos3" })
        .raw()
        .toBuffer()
    )
  );
  const info = await sharp(Buffer.concat(small), {
    raw: { width: ww, height: hh * small.length, channels: 4, pageHeight: hh },
  })
    .webp({
      quality: big ? 52 : 58,
      alphaQuality: 62,
      effort: 6,
      smartSubsample: true,
      loop: 0,
      delay: Array(small.length).fill(1000 / o.fps),
    })
    .toFile(`${out}/${name}.webp`);
  await sharp(small[Math.floor(small.length / 3)], { raw: { width: ww, height: hh, channels: 4 } })
    .webp({ quality: 84, alphaQuality: 90, effort: 6 })
    .toFile(`${out}/${name}-still.webp`);
  console.log(
    name,
    `${ww}x${hh}`,
    Math.round(info.size / 1024) + " KB",
    "shown",
    Math.round((o.high * ww) / hh) + "x" + o.high,
    Date.now() - t0,
    "ms"
  );
}
await b.close();
