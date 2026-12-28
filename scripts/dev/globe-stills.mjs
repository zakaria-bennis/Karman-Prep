/*
 * Takes the still pictures of the globe on /sat-prep, by day and at night, from the live one (public/globe/still-*.webp):
 * what a visitor sees until it is drawn, and where a device cannot draw it.
 *
 *   node scripts/dev/globe-stills.mjs [http://localhost:3000]
 */
import { chromium } from "@playwright/test";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal"] });
for (const [name, scheme] of [
  ["day", "light"],
  ["night", "dark"],
]) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1.5,
    colorScheme: scheme,
  });
  await page.goto(`${base}/sat-prep`, { waitUntil: "load", timeout: 180_000 });
  await page.evaluate((mode) => (document.getElementById("ks").dataset.mode = mode), scheme);
  await page.waitForSelector("[data-drawn] canvas[class*=HoloGlobe]", { timeout: 60_000 });
  await page.waitForTimeout(4000);
  const url = await page.evaluate(() => window.__globe());
  await sharp(Buffer.from(url.split(",")[1], "base64"))
    .resize(1000)
    .webp({ quality: 62, alphaQuality: 100 })
    .toFile(`public/globe/still-${name}.webp`);
  await page.close();
}
await browser.close();
