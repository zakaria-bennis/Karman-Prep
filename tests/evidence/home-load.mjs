// How fast the home page loads, measured on a production build (`next build` and `next start`) by
// logo-motion-evidence.yml, on this branch and on the branch it goes into: the HTML's size, raw and
// gzipped, and Largest Contentful Paint (median of five loads) on a phone with its CPU slowed four times
// and on a laptop, for a first visit (the intro plays) and a return visit (it does not).
// Usage: node tests/evidence/home-load.mjs <base url> <output json>
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const [base = "http://localhost:3100", out = "home-load.json"] = process.argv.slice(2);
const html = await (await fetch(`${base}/`)).text();
const result = {
  htmlBytes: Buffer.byteLength(html),
  htmlGzipBytes: gzipSync(html).length,
  lcp: {},
};

const browser = await chromium.launch();
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const looks = [
  { name: "phone-cpu4x", viewport: { width: 390, height: 844 }, mobile: true, cpu: 4 },
  { name: "laptop", viewport: { width: 1280, height: 800 }, mobile: false, cpu: 1 },
];
for (const look of looks) {
  for (const visit of ["first", "return"]) {
    const runs = [];
    for (let i = 0; i < 5; i++) {
      const ctx = await browser.newContext({
        viewport: look.viewport,
        isMobile: look.mobile,
        hasTouch: look.mobile,
      });
      if (visit === "return")
        await ctx.addInitScript(() => sessionStorage.setItem("karman:intro-seen", "1"));
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      if (look.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: look.cpu });
      await page.goto(`${base}/`, { waitUntil: "load" });
      await page.waitForTimeout(5000);
      const lcp = await page.evaluate(
        () =>
          new Promise((done) => {
            new PerformanceObserver((l) => {
              const e = l.getEntries();
              done(
                e.length
                  ? { ms: e[e.length - 1].startTime, el: e[e.length - 1].element?.tagName ?? "" }
                  : null
              );
            }).observe({ type: "largest-contentful-paint", buffered: true });
            setTimeout(() => done(null), 1000);
          })
      );
      if (lcp) runs.push(lcp);
      await ctx.close();
    }
    result.lcp[`${look.name}-${visit}`] = {
      medianMs: Math.round(median(runs.map((r) => r.ms))),
      runsMs: runs.map((r) => Math.round(r.ms)),
      element: runs[0]?.el,
    };
  }
}
await browser.close();
writeFileSync(out, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
