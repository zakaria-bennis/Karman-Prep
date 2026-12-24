// How alive a place is by itself: holds its camera still and measures what else moves in the picture.
//   node scripts/dev/place-motion.mjs <name>[,<name>...] [<folder for the maps>]
// For day and night: the share of the picture that has visibly changed after 1, 4 and 8 seconds, for the sky, the land
// and the whole, and how much it changed. A map (white: moves) goes into the folder. PW_CHROME: as in place-look.mjs.
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { extname, join } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";

const [names, out] = process.argv.slice(2);
if (!names) throw new Error("usage: place-motion.mjs <name>[,<name>...] [<folder>]");
if (out) mkdirSync(out, { recursive: true });
const [W, H] = [960, 600];
const VISIBLE = 2.5; // of 255, after the camera's grain is smoothed away: less than this nobody sees
const AFTER = [1, 4, 8];
const TYPES = { ".webp": "image/webp", ".mp4": "video/mp4" };

// the same place with a camera on a tripod
const tripod = {
  name: "tripod",
  setup: (b) =>
    b.onLoad({ filter: /places\/glide\.ts$/ }, () => ({
      loader: "ts",
      contents:
        "export const glide = (_t: number) => ({ ahead: 0, side: 0, up: 0 }); export const framing = () => [0, 0, 1];",
    })),
};
let script = "";
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]);
  if (path === "/place.js")
    return res.writeHead(200, { "content-type": "text/javascript" }).end(script);
  const file = join("public", path);
  if (path.startsWith("/places/") && !path.includes("..") && existsSync(file)) {
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    return createReadStream(file).pipe(res);
  }
  if (path !== "/") return res.writeHead(404).end();
  res.writeHead(200, { "content-type": "text/html" });
  res.end('<body style="margin:0"><canvas id="c"></canvas><script src="/place.js"></script>');
});
await new Promise((ok) => server.listen(0, ok));
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROME || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const smooth = async (url) =>
  sharp(Buffer.from(url.split(",")[1], "base64"))
    .removeAlpha()
    .blur(1.6)
    .raw()
    .toBuffer();
for (const name of names.split(",")) {
  const bundle = await build({
    entryPoints: [`src/lib/places/${name}/scene.ts`],
    bundle: true,
    format: "iife",
    globalName: "PLACE",
    write: false,
    logLevel: "error",
    plugins: [tripod],
  });
  script = bundle.outputFiles[0].text;
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("ERROR", name, e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.evaluate(
    async ([w, h]) => {
      window.place = await window.PLACE.load(document.getElementById("c"), false, true);
      window.place.size(w, h);
    },
    [W, H]
  );
  const depth = existsSync(`public/places/${name}/depth.webp`)
    ? await sharp(`public/places/${name}/depth.webp`)
        .resize(W, H, { fit: "fill" })
        .removeAlpha()
        .raw()
        .toBuffer()
    : null;
  const film = existsSync(`public/places/${name}/water-day.mp4`);
  for (const [light, day] of [
    ["day", 1],
    ["night", 0],
  ]) {
    const shot = (time) =>
      page.evaluate(
        ([d, t]) => {
          window.place.draw({ time: t, day: d, lean: [0, 0] });
          return document.getElementById("c").toDataURL("image/png");
        },
        [day, time]
      );
    if (film) for (let i = 0; i < 12; i++) (await shot(20), await page.waitForTimeout(60)); // the film starts
    const first = await smooth(await shot(20));
    const from = Date.now();
    const row = [];
    let map;
    for (const after of AFTER) {
      if (film)
        while (Date.now() - from < after * 1000) (await shot(20), await page.waitForTimeout(80));
      const now = await smooth(await shot(20 + after));
      const seen = { sky: [0, 0], land: [0, 0] };
      let sum = 0;
      map = Buffer.alloc(W * H);
      for (let i = 0; i < W * H; i++) {
        const j = i * 3;
        const change = Math.max(...[0, 1, 2].map((c) => Math.abs(now[j + c] - first[j + c])));
        const part = depth && depth[j] > 252 ? "sky" : "land";
        seen[part][1]++;
        if (change > VISIBLE) (seen[part][0]++, (sum += change));
        map[i] = Math.min(255, change * 12);
      }
      const all = seen.sky[0] + seen.land[0];
      const share = ([a, b]) =>
        (b > W * H * 0.02 ? `${Math.round((100 * a) / b)}` : "-").padStart(3);
      row.push(
        `${after}s ${String(Math.round((100 * all) / (W * H))).padStart(3)}% (sky ${share(seen.sky)} land ${share(seen.land)}, by ${(all ? sum / all : 0).toFixed(1).padStart(4)})`
      );
    }
    console.log(name.padEnd(15), light.padEnd(5), row.join("  "));
    if (out)
      await sharp(map, { raw: { width: W, height: H, channels: 1 } })
        .jpeg()
        .toFile(join(out, `${name}-${light}.jpg`));
  }
  await page.close();
}
await browser.close();
server.close();
