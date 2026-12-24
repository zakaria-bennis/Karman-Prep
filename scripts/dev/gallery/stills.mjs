/*
 * Photographs the research gallery for where it is not drawn: each work for the reading version of the page, and the
 * hall from its entrance for the moment before the live one is ready. Run it after a new bake, beside the dev server:
 *   node scripts/dev/gallery/stills.mjs [http://localhost:3000]
 */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const out = new URL("../../../public/gallery/", import.meta.url);
const WORKS = ["retrieval", "spacing", "review", "mixed", "feedback", "tutoring", "steps", "ai"];

/* the second at which a work that moves has told its story */
const TOLD = { retrieval: 21, spacing: 13, mixed: 13.9, steps: 15.8, ai: 18 };

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });

async function open(width, height, hour) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
    colorScheme: hour === "day" ? "light" : "dark",
  });
  await page.goto(`${base}/research?mode=${hour === "day" ? "light" : "dark"}`);
  await page.waitForSelector("#ks[data-gallery=ready]", { state: "attached", timeout: 60_000 });
  /* every work hangs a few seconds later */
  await page.waitForTimeout(9000);
  await page.addStyleTag({
    content: `.gl-stage::before, .gl-pin, .gl-rail, .hd, .theme, nextjs-portal { display: none !important }
      .ks :is(.gl ~ *, .ft) { visibility: hidden !important }`,
  });
  return page;
}
async function photograph(page, args, name, quality) {
  await page.evaluate((a) => window.__walk(...a), args);
  const shot = await page.screenshot({ type: "png" });
  const file = await sharp(shot).webp({ quality, effort: 6 }).toBuffer();
  writeFileSync(new URL(`${name}.webp`, out), file);
  console.log(name, Math.round(file.length / 1024), "KB");
}

for (const hour of ["day", "dusk"]) {
  const day = hour === "day" ? 1 : 0;
  const works = await open(960, 866, hour);
  for (const [i, key] of WORKS.entries()) {
    await photograph(works, [i + 1, day, 20, [0.05, 0.95], TOLD[key]], `still-${key}-${hour}`, 74);
  }
  await works.close();
  for (const [name, w, h] of [
    ["hall", 1710, 900],
    ["hall-tall", 1000, 900],
  ]) {
    const page = await open(w, h, hour);
    await photograph(page, [0, day, 20], `${name}-${hour}`, 58);
    await page.close();
  }
}
await browser.close();
