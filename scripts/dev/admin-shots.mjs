// usage: node shots.mjs <outdir> <mode:dark|light> <size:phone|desktop> path1 path2 ...
import { chromium } from "@playwright/test";
const [out, mode, size, ...paths] = process.argv.slice(2);
const vp = size === "phone" ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const browser = await chromium.launch({
  executablePath:
    process.env.KP_CHROME ||
    "/Users/zakariabennis/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell",
});
const ctx = await browser.newContext({
  viewport: vp,
  deviceScaleFactor: size === "phone" ? 2 : 1,
  hasTouch: size === "phone",
  isMobile: size === "phone",
});
await ctx.addInitScript((m) => {
  try {
    localStorage.setItem("karman-site-theme", m);
  } catch {}
}, mode);
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
page.on("pageerror", (e) => errors.push("PAGEERROR " + String(e).slice(0, 300)));
for (const p of paths) {
  const t0 = Date.now();
  const res = await page
    .goto("http://localhost:3140" + p, { waitUntil: "networkidle", timeout: 240000 })
    .catch((e) => ({ status: () => "ERR " + e.message.slice(0, 80) }));
  await page.waitForTimeout(1500);
  const name = (p.replace(/[/?=&#]+/g, "_").replace(/^_/, "") || "root") + `-${size}-${mode}.png`;
  // the landscape is fixed to the screen, so a full-page picture would show bare paper past the first
  // screen: stretch the window to the page's height for the picture instead, then put it back
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: vp.width, height: Math.min(tall, 4000) });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${name}` });
  await page.setViewportSize(vp);
  // a full-page picture draws the fixed bar where the first screen ends; this one is what a phone
  // really shows at the end of a scroll, bar and all
  if (size === "phone") {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}/${name.replace(".png", "-end.png")}` });
  }
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  console.log(
    p,
    res?.status?.(),
    `${Date.now() - t0}ms`,
    page.url().replace("http://localhost:3140", ""),
    sideways ? "SIDEWAYS-SCROLL" : "",
    name
  );
}
console.log("errors:", JSON.stringify([...new Set(errors)], null, 1));
await browser.close();
