// Takes each card's picture with the engine itself, one a level: public/skill-cards/<skill id>-<level>.webp, 0 to 4. They
// are the 2D cards, and stand in for the 3D ones until those are ready. Run after build.mjs: `npm run cards:bake`, or
// `npm run cards:bake -- 4` for some levels only.
import { existsSync, readFileSync } from "node:fs";
import http from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../../public/skill-cards");
const asked = process.argv.slice(2).map(Number);
const LEVELS = asked.length ? asked : [0, 1, 2, 3, 4];
const TYPE = { js: "text/javascript", woff2: "font/woff2", webp: "image/webp" };
const server = http
  .createServer((q, r) => {
    const f = join(OUT, q.url.slice(1));
    if (q.url === "/") return r.writeHead(200, { "content-type": "text/html" }).end("<body>");
    if (!existsSync(f)) return r.writeHead(404).end();
    r.writeHead(200, { "content-type": TYPE[f.split(".").pop()] }).end(readFileSync(f));
  })
  .listen(0);
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("page error:", String(e)));
await page.goto(`http://localhost:${server.address().port}/`);
const ids = [
  ...readFileSync(join(OUT, "../../src/lib/skills/ids72.ts"), "utf8").matchAll(/id: "([^"]+)"/g),
].map((m) => m[1]);
await page.evaluate(async () => {
  const { createCards } = await import("/engine.js");
  window.sheet = document.createElement("canvas");
  window.cards = createCards(window.sheet, { base: "/", keep: 12 });
});
let bytes = 0;
for (const id of ids) {
  const urls = await page.evaluate(
    async ([id, levels]) => {
      const out = [];
      for (const level of levels) {
        if (!(await window.cards.want(id, level))) throw new Error(`${id} could not be made`);
        window.cards.begin(600, 840);
        window.cards.card(id, level, { x: 300, y: 420, h: 840, yaw: 0, pitch: 0 }, 3.2);
        const c = document.createElement("canvas");
        c.width = 310;
        c.height = 434;
        const x = c.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(window.sheet, 5, 7, 300, 420);
        out.push(c.toDataURL("image/png"));
      }
      return out;
    },
    [id, LEVELS]
  );
  for (const [i, url] of urls.entries()) {
    const made = await sharp(Buffer.from(url.split(",")[1], "base64"))
      .webp({ quality: 78, alphaQuality: 85, effort: 6 })
      .toFile(join(OUT, `${id}-${LEVELS[i]}.webp`));
    bytes += made.size;
  }
}
console.log(`${ids.length * LEVELS.length} pictures, ${(bytes / 1e6).toFixed(1)} MB`);
await browser.close();
server.close();
