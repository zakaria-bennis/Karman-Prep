// Photographs our cabin as the sign-in and sign-up pages show it at rest: what a visitor who starts there sees until
// it is drawn, and all that a device without a graphics card ever sees (SiteValley.module.css). Run it again after
// any change to the village, its light or way.ts.
//   npm run dev:next   (in another terminal), then:
//   node scripts/dev/village/stills.mjs [in|up|desk]
// "desk" is the tutor plan's welcome page; the dev server must not run as a tutor with a plan, who is sent on.
// Works without a graphics card, slowly. PW_CHROME: a Chrome to use in place of Playwright's own.
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.env.BASE ?? "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROME || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
for (const which of process.argv[2] ? [process.argv[2]] : ["in", "up", "desk"])
  for (const [name, width, height] of [
    ["", 1890, 1036],
    ["-tall", 720, 1403],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.addInitScript(() => {
      sessionStorage.setItem("karman:valley-soft", "1");
      sessionStorage.setItem("karman:cabin-seen", "1");
    });
    await page.goto(base + (which === "desk" ? "/tutors/welcome" : `/auth/sign-${which}`), {
      waitUntil: "commit",
    });
    await page.waitForFunction(() => document.getElementById("ks")?.dataset.cabin === "up", null, {
      timeout: 120_000,
    });
    for (const [light, night] of [
      ["day", 0],
      ["dusk", 1],
    ]) {
      const shot = await page.evaluate((n) => {
        const canvas = document.querySelector("[data-backdrop] canvas");
        window.__visit(9, n, 4e6);
        return canvas.toDataURL("image/png");
      }, night);
      const out = `public/valley/village/still-${which}-${light}${name}.webp`;
      const done = await sharp(Buffer.from(shot.split(",")[1], "base64"))
        .resize(width)
        .webp({ quality: 74 })
        .toFile(out);
      console.log(out, `${done.width}x${done.height}`, `${Math.round(done.size / 1024)} KB`);
    }
    await page.close();
  }
await browser.close();
