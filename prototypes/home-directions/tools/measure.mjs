// Times the preview home page's first screen on a phone with a slowed CPU, against the live home page's code
// on the same dev server: first paint (the words are readable here: they are plain HTML on paper), the largest
// paint, and the moment the paper is cut. A dev server is slower than the real site, so read the
// numbers side by side, not as the real site's speed.
//   node tools/measure.mjs
import { createRequire } from "module";
import path from "path";
const require = createRequire(path.resolve("../../package.json"));
const { chromium } = require("playwright");

const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--ignore-gpu-blocklist"] });
async function run(url) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  await ctx.route(/\/api\/(track|consent)/, (r) => r.fulfill({ status: 204, body: "" }));
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    window.__t = {};
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__t.fcp = e.startTime;
    }).observe({ type: "paint", buffered: true });
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) window.__t.lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    const mo = new MutationObserver(() => {
      if (!window.__t.cut && document.querySelector("[data-cut-ready]")) window.__t.cut = performance.now();
    });
    addEventListener("DOMContentLoaded", () =>
      mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-cut-ready"] })
    );
  });
  await page.goto(url, { waitUntil: "load", timeout: 180000 });
  await page.waitForTimeout(8000);
  const t = await page.evaluate(() => {
    const js = performance
      .getEntriesByType("resource")
      .filter((e) => e.initiatorType === "script" || /\.js(\?|$)/.test(e.name));
    return {
      ...window.__t,
      scripts: js.length,
      scriptKB: Math.round(js.reduce((a, e) => a + (e.transferSize || 0), 0) / 1024),
    };
  });
  await ctx.close();
  return t;
}
const r = (n) => (n === undefined ? "n/a" : `${Math.round(n)} ms`);
for (const [name, url] of [
  ["live home  /", "http://localhost:3311/"],
  ["preview    /preview/home", "http://localhost:3311/preview/home"],
]) {
  await run(url); /* once to compile and warm the dev server */
  const t = await run(url);
  console.log(
    `${name}: first paint ${r(t.fcp)}, largest paint ${r(t.lcp)}, paper cut ${r(t.cut)}, scripts ${t.scripts} (${t.scriptKB} KB dev, unminified)`
  );
}
await browser.close();
