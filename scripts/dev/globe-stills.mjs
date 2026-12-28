/*
 * Takes the still pictures of the globe on /sat-prep, by day and at dusk, from the live one (public/globe/still-*.webp):
 * what a visitor sees until it is drawn, with reduced motion, and where a device cannot draw it.
 *
 *   node scripts/dev/globe-stills.mjs [http://localhost:3000]
 */
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1.5,
});
await page.goto(`${base}/sat-prep`, { waitUntil: "load", timeout: 180_000 });
await page.waitForSelector("[data-painted] canvas[class*=CountryGlobe]", { timeout: 60_000 });
await page.waitForTimeout(4000);
for (const [name, day] of [
  ["day", 1],
  ["dusk", 0],
]) {
  const url = await page.evaluate((d) => window.__globe(d), day);
  writeFileSync(`public/globe/still-${name}.webp`, Buffer.from(url.split(",")[1], "base64"));
}
await browser.close();
