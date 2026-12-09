// Plays the rally sketch on a phone, a tablet and a desktop size and keeps pictures and a report.
// Usage: node prototypes/offline-game-2026-12-07/walk.mjs <outDir>   (run from the repo root)
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const out = process.argv[2] ?? "tmp/rally";
const PORT = 4899;
mkdirSync(out, { recursive: true });
const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 900));

const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
const only = process.argv[3]?.split(",");
for (const key of Object.keys(SIZES)) if (only && !only.includes(key)) delete SIZES[key];
const report = {};
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const view of ["dark", "light"]) {
    for (const [size, context] of Object.entries(SIZES)) {
      const name = `${view}-${size}`;
      const ctx = await browser.newContext(context);
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
      await page.goto(`http://127.0.0.1:${PORT}/prototypes/offline-game-2026-12-07/rally.html?mode=${view}`);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${out}/${name}-1-start.png` });
      const y = context.viewport.height * 0.8;
      const follow = async (ms) => {
        const end = Date.now() + ms;
        while (Date.now() < end) {
          const x = await page.evaluate(() => window.__screenX(window.__rally.bx));
          await page.mouse.move(x, y);
          await page.waitForTimeout(40);
        }
      };
      await follow(4200);
      await page.screenshot({ path: `${out}/${name}-2-rally.png` });
      await follow(3000);
      const played = await page.evaluate(() => ({ ...window.__rally }));
      // then stop playing: Karman should take a point, and the page should say so
      await page.mouse.move(8, y);
      await page.waitForTimeout(5000);
      await page.screenshot({ path: `${out}/${name}-3-left-alone.png` });
      const after = await page.evaluate(() => ({
        you: window.__rally.you,
        kar: window.__rally.kar,
        shown: [document.getElementById("you").textContent, document.getElementById("kar").textContent],
        hintGone: document.getElementById("hint").classList.contains("gone"),
        sideways: document.documentElement.scrollWidth > innerWidth + 1,
        gl: !!document.getElementById("c").getContext("webgl2"),
      }));
      let keys = null;
      if (size === "desktop") {
        const before = await page.evaluate(() => window.__rally.px);
        await page.keyboard.down("ArrowRight");
        await page.waitForTimeout(350);
        await page.keyboard.up("ArrowRight");
        keys = { before, after: await page.evaluate(() => window.__rally.px) };
      }
      report[name] = { rallyWhilePlaying: played.rally, speed: played.speed, scoreWhilePlaying: [played.you, played.kar], after, keys, errors: [...new Set(errors)] };
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  server.kill();
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
