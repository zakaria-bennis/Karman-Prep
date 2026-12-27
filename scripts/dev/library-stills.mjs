// Takes the Library scene's still pictures: what the page ends on where the scene itself cannot be drawn (no graphics
// card, or its download failed: LibraryHero.tsx). For each shape the scene is laid out in, both halves, and each half as
// it fills the screen. Run it again after any change to the scene (heroes/), beside a dev server signed in as a student.
//   node scripts/dev/library-stills.mjs http://localhost:3400
import { mkdirSync, statSync } from "node:fs";
import { chromium } from "playwright-core";
import sharp from "sharp";

const base = process.argv[2];
if (!base) throw new Error("usage: library-stills.mjs <address of a dev server>");
mkdirSync("public/library/still", { recursive: true });
// with this computer's own graphics card: without one the page shows the very pictures this makes
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--use-angle=metal", "--ignore-gpu-blocklist"],
});
for (const [name, width, height, by] of [
  ["wide", 1440, 900, 4 / 3],
  ["tablet", 820, 1180, 1.25],
  ["phone", 390, 844, 1.5],
]) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    // the scene at rest, whole: nothing still opening or passing
    reducedMotion: "reduce",
  });
  await page.addInitScript(() => {
    // no first tour, and no challenge question, in front of it
    localStorage.setItem("kp:tour-done", "1");
  });
  await page.goto(`${base}/dashboard/student?page=library`);
  await page.locator("[data-ready]:has(> [data-covered])").waitFor({ timeout: 120_000 });
  await page.waitForTimeout(3000);
  await page.keyboard.press("Escape");
  for (const [end, open] of [
    ["", null],
    ["-reading", "Reading and Writing skills"],
    ["-math", "Math skills"],
  ]) {
    if (open) await page.getByRole("button", { name: open, exact: true }).click();
    // only the scene: no name, no signs, no lists, no menu
    const bare = await page.addStyleTag({
      content: `body * { visibility: hidden !important } [data-ready] canvas { visibility: visible !important }`,
    });
    await page.waitForTimeout(2000);
    const shot = await page.screenshot();
    await bare.evaluate((style) => style.remove());
    if (open)
      await page
        .getByRole("button", { name: /^(Back to )?Library/ })
        .first()
        .click();
    const { channels } = await sharp(shot).stats();
    if (Math.max(...channels.map((c) => c.stdev)) < 3)
      throw new Error(`the ${name}${end} scene drew nothing`);
    const to = `public/library/still/${name}${end}.webp`;
    await sharp(shot)
      .resize(Math.round(width * by), Math.round(height * by), { fit: "fill" })
      .webp({ quality: 80, smartSubsample: true, effort: 6 })
      .toFile(to);
    console.log(to, Math.round(statSync(to).size / 1000), "KB");
  }
  await page.close();
}
await browser.close();
