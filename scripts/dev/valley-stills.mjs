// Photographs the site's valley (src/lib/valley) from its first place, by day and at dusk, wide and tall: the
// pictures a page shows until the live valley is drawn (SiteValley.module.css). Run it again after any change
// to the valley's land, light or camera.
//   npm run dev:next   (in another terminal), then:
//   node scripts/dev/valley-stills.mjs [baseUrl]
// Works without a graphics card, slowly. PW_CHROME: a Chrome to use in place of Playwright's own.
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const only = process.argv[3];
const browser = await chromium.launch({
  executablePath: process.env.PW_CHROME || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
for (const [name, width, height] of [
  ["", 1890, 810],
  ["-tall", 720, 1280],
]) {
  if (only && only !== (name || "wide")) continue;
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  await page.addInitScript(() => {
    sessionStorage.setItem("karman:valley-soft", "1");
    sessionStorage.setItem("karman:intro-seen", "1");
  });
  await page.goto(`${base}/`, { waitUntil: "commit" });
  await page.waitForFunction(() => typeof window.__flight === "function", null, {
    timeout: 60_000,
  });
  for (const [light, night] of [
    ["day", 0],
    ["dusk", 1],
  ]) {
    const shot = await page.evaluate((n) => {
      const canvas = document.querySelector("[data-backdrop] canvas");
      window.__flight(0, n, 40, 4e6);
      return canvas.toDataURL("image/png");
    }, night);
    const out = `public/valley/still-${light}${name}.webp`;
    const done = await sharp(Buffer.from(shot.split(",")[1], "base64"))
      .webp({ quality: 74 })
      .toFile(out);
    console.log(out, `${done.width}x${done.height}`, `${Math.round(done.size / 1024)} KB`);
  }
  await page.close();
}
await browser.close();
