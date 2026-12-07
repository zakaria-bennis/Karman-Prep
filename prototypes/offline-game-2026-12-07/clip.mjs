// Records a short clip of the rally sketch being played. Usage: node .../clip.mjs <outDir> [phone|desktop]
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "tmp/rally-clip";
const phone = process.argv[3] === "phone";
const PORT = 4899;
mkdirSync(out, { recursive: true });
const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 900));
const viewport = phone ? { width: 390, height: 844 } : { width: 1280, height: 700 };
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, recordVideo: { dir: out, size: viewport } });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/prototypes/offline-game-2026-12-07/rally.html`);
  const y = viewport.height * 0.85;
  const end = Date.now() + 16000;
  let lag = 0;
  while (Date.now() < end) {
    // play like a person: follow the ball a little late, and sometimes not well enough
    const { x, rally } = await page.evaluate(() => ({ x: window.__screenX(window.__rally.bx), rally: window.__rally.rally }));
    lag += (x - lag) * (rally >= 4 ? 0.1 : 0.45);
    await page.mouse.move(lag, y);
    await page.waitForTimeout(33);
  }
  await ctx.close();
} finally {
  await browser.close();
  server.kill();
}
