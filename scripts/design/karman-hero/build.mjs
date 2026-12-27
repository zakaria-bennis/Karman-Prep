// Draws Karman's flight (founder, 2026-12-23): his body, suit, cape and tail, without his face, which is the
// site's own and is laid on top by the page (HeroKarman.tsx). Nothing here is a picture from elsewhere: the
// body is a skeleton with one surface over it, every garment is that surface let out by a cloth's thickness
// and cut (map.glsl), and the cape is simulated cloth (cloth.mjs).
//
//   node scripts/design/karman-hero/build.mjs              all 80 frames, about a minute, into public/scenes/hero
//   node scripts/design/karman-hero/build.mjs --try 0,.5   only these moments, as PNGs to look at
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdirSync, mkdtempSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { iron, mesh, simulate, tail, ties } from "./cloth.mjs";
import { pose, uniforms } from "./pose.mjs";

const FRAMES = 80;
const [WIDTH, HEIGHT, FINER] = [720, 574, 3];
/** The window onto the model: its middle, half its width and height, how far the eye is, an edge's width. */
const VIEW = {
  cx: -0.3,
  cy: 0.125,
  hw: 1.2,
  hh: (1.2 * HEIGHT) / WIDTH,
  D: 4.6,
  line: 0.0085,
  edge: 1,
};

const tries = process.argv.indexOf("--try");
const moments =
  tries > 0
    ? process.argv[tries + 1].split(",").map(Number)
    : Array.from({ length: FRAMES }, (_, i) => i / FRAMES);

const read = (file) => readFileSync(join(import.meta.dirname, file), "utf8");
const withBody = (file) => read(file).replace("//MAP", () => read("map.glsl"));
const bytes = (list) => Buffer.from(list.buffer).toString("base64");

const cape = simulate({ N: FRAMES });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
await page.addScriptTag({ content: read("page.js") });
await page.evaluate((src) => window.hero.init(src), {
  gbuf: withBody("gbuf.frag"),
  shade: withBody("shade.frag"),
  cv: read("cape.vert"),
  cf: read("cape.frag"),
  down: read("down.frag"),
});

const frames = [];
for (const at of moments) {
  const p = pose(at);
  const now = cape.frames[Math.round(at * FRAMES) % FRAMES];
  const sheets = [
    { ...mesh(iron(now, cape.NX, cape.NY), cape.NX, cape.NY, 4), ids: [17, 18] },
    ...ties(at, p).map((tie) => ({ ...tie, ids: [19, 19] })),
    { ...tail(p), ids: [20, 20] },
  ];
  const pixels = await page.evaluate((job) => window.hero.render(job), {
    u: uniforms(p, VIEW),
    sheets: sheets.map((s) => ({
      ids: s.ids,
      v: bytes(new Float32Array(s.v)),
      i: bytes(new Uint32Array(s.i)),
    })),
    w: WIDTH,
    h: HEIGHT,
    ss: FINER,
  });
  const raw = { width: WIDTH, height: HEIGHT, channels: 4 };
  frames.push(await sharp(Buffer.from(pixels, "base64"), { raw }).flip().png().toBuffer());
}
// Chrome can hang as it closes after drawing: it is not waited for
await Promise.race([browser.close(), new Promise((done) => setTimeout(done, 2500))]);

if (tries > 0) {
  const out = mkdtempSync(join(tmpdir(), "karman-hero-"));
  for (const [i, frame] of frames.entries())
    await sharp(frame).toFile(join(out, `at-${moments[i]}.png`));
  console.log(out);
} else {
  const out = "public/scenes/hero";
  mkdirSync(out, { recursive: true });
  await sharp(frames[0])
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(`${out}/karman-still.webp`);
  await sharp(frames, { join: { animated: true } })
    .webp({
      quality: 64,
      alphaQuality: 80,
      effort: 4,
      loop: 0,
      delay: frames.map(() => 3200 / FRAMES),
      smartSubsample: true,
    })
    .toFile(`${out}/karman-flight.webp`);
  for (const name of ["still", "flight"])
    console.log(name, Math.round(statSync(`${out}/karman-${name}.webp`).size / 1024), "KB");
}
process.exit(0);
