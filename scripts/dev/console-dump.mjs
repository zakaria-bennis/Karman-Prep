// Prints every console error and warning a page raises, in full. Usage: node scripts/dev/console-dump.mjs <url>
import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  executablePath:
    process.env.KP_CHROME ||
    "/Users/zakariabennis/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell",
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: process.env.REDUCE ? "reduce" : "no-preference",
});
page.on(
  "console",
  (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 2500))
);
page.on("pageerror", (e) => console.log("PAGEERROR", e.message.slice(0, 800)));
await page.goto(process.argv[2], { waitUntil: "networkidle", timeout: 240000 });
await page.waitForTimeout(2500);
await browser.close();
