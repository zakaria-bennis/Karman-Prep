// Takes each card's picture with the engine itself, one a level: public/skill-cards/<skill id>-<level>.webp, 0 to 4. They
// are the 2D cards, and stand in for the 3D ones until those are ready. The cards' back is taken too, back-<level>.webp:
// it stands for a skill whose own picture is not drawn yet. Run after build.mjs: `npm run cards:bake`, or
// `npm run cards:bake -- 4` for some levels only, `npm run cards:bake -- back m-circles` for some cards only.
import { existsSync, readFileSync } from "node:fs";
import http from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "../../../public/skill-cards");
const only = process.argv.slice(2).filter((a) => !/^\d$/.test(a));
const asked = process.argv
  .slice(2)
  .filter((a) => /^\d$/.test(a))
  .map(Number);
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
// a card to turn over
const ANY = "m-circles";
const drawn = await page.evaluate(async () => {
  const { createCards } = await import("/engine.js");
  window.sheet = document.createElement("canvas");
  window.cards = createCards(window.sheet, { base: "/", keep: 12 });
  return window.cards.skills;
});
const ids = ["back", ...drawn].filter((id) => !only.length || only.includes(id));
let bytes = 0;
for (const id of ids) {
  const urls = await page.evaluate(
    async ([id, levels, any]) => {
      const out = [];
      const turned = id === "back";
      const card = turned ? any : id;
      for (const level of levels) {
        const made = turned
          ? await window.cards.prepareChange(card, level, level)
          : await window.cards.want(card, level);
        if (!made) throw new Error(`${id} could not be made`);
        window.cards.begin(600, 840);
        const yaw = turned ? Math.PI : 0;
        window.cards.card(card, level, { x: 300, y: 420, h: 840, yaw, pitch: 0 }, 3.2);
        const c = document.createElement("canvas");
        c.width = 310;
        c.height = 434;
        const x = c.getContext("2d");
        x.imageSmoothingQuality = "high";
        x.drawImage(window.sheet, 5, 7, 300, 420);
        if (turned && level === 4) {
          // Platinum's window is deep blue on every card's face; its back has none, and would pass for Silver
          const blue = x.createRadialGradient(155, 177, 10, 155, 177, 200);
          blue.addColorStop(0, "#3f97ee");
          blue.addColorStop(1, "#0d3f8c");
          x.globalCompositeOperation = "multiply";
          x.fillStyle = blue;
          x.beginPath();
          x.roundRect(28.7, 30.7, 252.7, 291.3, 7.5);
          x.fill();
        }
        out.push(c.toDataURL("image/png"));
      }
      return out;
    },
    [id, LEVELS, ANY]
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
