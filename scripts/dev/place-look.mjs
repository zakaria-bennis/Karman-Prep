// Photographs a live place without the site or a graphics card, in seconds: for looking while you make it.
//   node scripts/dev/place-look.mjs <name> <out folder> <width>x<height> <file>,<day>[,<seconds>] ...
//   node scripts/dev/place-look.mjs lake /tmp/look 960x600 dusk,0 day,1 later,0,30
// <day> is 0 (dark mode) to 1 (light mode). A width under 600 draws the phone version. Give several moments
// in one call: the place loads once. PLACE_TRIPOD=1 holds the camera still, to see what else moves. PW_CHROME: a Chrome to use in place of Playwright's own.
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";

const [name, out, size, ...moments] = process.argv.slice(2);
if (!moments.length)
  throw new Error("usage: place-look.mjs <name> <out> <w>x<h> <file>,<day>[,<seconds>] ...");
const [width, height] = size.split("x").map(Number);
mkdirSync(out, { recursive: true });
const tripod = {
  name: "tripod",
  setup: (b) =>
    b.onLoad({ filter: /places\/glide\.ts$/ }, () => ({
      loader: "ts",
      contents:
        "export const glide = (_t: number) => ({ ahead: 0, side: 0, up: 0 }); export const framing = () => [0, 0, 1];",
    })),
};
const bundle = await build({
  plugins: process.env.PLACE_TRIPOD ? [tripod] : [],
  entryPoints: [`src/lib/places/${name}/scene.ts`],
  bundle: true,
  format: "iife",
  globalName: "PLACE",
  write: false,
  logLevel: "error",
});
const TYPES = { ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]);
  if (path === "/place.js") {
    res.writeHead(200, { "content-type": "text/javascript" });
    return res.end(bundle.outputFiles[0].text);
  }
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
const page = await browser.newPage({ viewport: { width, height } });
page.on("pageerror", (e) => console.log("ERROR", e.message));
page.on("console", (m) => m.type() === "error" && console.log("ERROR", m.text().slice(0, 900)));
await page.goto(`http://localhost:${server.address().port}/`);
await page.evaluate(
  async ([w, h]) => {
    window.place = await window.PLACE.load(document.getElementById("c"), w < 600, true);
    window.place.size(w, h);
  },
  [width, height]
);
for (const moment of moments) {
  const [file, day, time] = moment.split(",");
  const from = Date.now();
  const shot = await page.evaluate(
    ([d, t]) => {
      window.place.draw({ time: t, day: d, lean: [0, 0] });
      return document.getElementById("c").toDataURL("image/jpeg", 1);
    },
    [Number(day), Number(time ?? 20)]
  );
  writeFileSync(join(out, `${file}.jpg`), Buffer.from(shot.split(",")[1], "base64"));
  console.log(join(out, `${file}.jpg`), `${Date.now() - from} ms`);
}
await browser.close();
server.close();
