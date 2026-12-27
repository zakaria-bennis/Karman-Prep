// How fast each page and portal opens in Chromium, on a production build (`next build`, `next start`), run by
// page-speed.yml on this branch and on the branch it goes into, both served on the one runner and visited in
// turn, so a slower or faster runner cannot pass for a change. For each page (pages.mjs), the middle of three:
//   firstByte  the server's first byte
//   seen       the largest thing on the first screen is painted (Largest Contentful Paint)
//   answers    the page's own code has taken over, so a button works
//   scene      the live landscape behind the page stands (0 where the page has none, or it did not come in time)
//   freeze     the longest single stretch the page could not answer a tap
// Two visitors: a laptop as it is, and a phone with its processor slowed four times on a 9 Mbit/s connection with
// 60 ms of delay. Each opens the page twice: a first visit with nothing kept, and a second with the files kept.
// A runner has no graphics card: the landscape is drawn in software (as in playwright.config.ts's `evidence`
// project), so `scene` and `freeze` are slower here than on a real phone or laptop, and a second visit to a page
// whose landscape flies on from the last one (Pricing, Program, Private tutoring) can take many seconds here that
// a graphics card does not. Read before against after.
// Usage: node tests/evidence/page-speed.mjs <output json> <side=base url> [<side=base url>] [--only name,name]
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { PAGES } from "./pages.mjs";

const args = process.argv.slice(2);
const at = args.indexOf("--only");
const only = at < 0 ? "" : args.splice(at, 2)[1];
const [out = "page-speed.json", ...sides] = args;
const SIDES = (sides.length ? sides : ["after=http://localhost:3100"]).map((side) => {
  const cut = side.indexOf("=");
  return { side: side.slice(0, cut), base: side.slice(cut + 1) };
});
const pages = only ? PAGES.filter((p) => only.split(",").includes(p.name)) : PAGES;
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const RUNS = 3;
const LOOKS = [
  { name: "laptop", viewport: { width: 1280, height: 800 }, mobile: false, cpu: 1, net: null },
  {
    name: "phone",
    viewport: { width: 390, height: 844 },
    mobile: true,
    cpu: 4,
    net: { down: 9_000_000 / 8, up: 9_000_000 / 8, delay: 60 },
  },
];

function watch() {
  const m = (window.__speed = { lcp: 0, answers: 0, scene: 0, freeze: 0 });
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (m.lcp = e.startTime))).observe({
      type: "largest-contentful-paint",
      buffered: true,
    });
  } catch {
    // not reported
  }
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    m.freeze = Math.max(m.freeze, now - last - 16);
    last = now;
    // React marks each element it has taken over
    if (!m.answers)
      for (const el of document.querySelectorAll("button, a[href]"))
        if (Object.keys(el).some((k) => k.startsWith("__reactProps"))) {
          m.answers = now;
          break;
        }
    if (!m.scene && document.querySelector("[data-painted], [data-valley=ready]")) m.scene = now;
  }, 16);
}

const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const rows = [];
for (const { name, path, as } of pages) {
  for (const look of LOOKS) {
    const runs = Object.fromEntries(SIDES.map(({ side }) => [side, { first: [], second: [] }]));
    for (const { side, base } of Array.from({ length: RUNS }, () => SIDES).flat()) {
      const context = await browser.newContext({
        viewport: look.viewport,
        isMobile: look.mobile,
        hasTouch: look.mobile,
        deviceScaleFactor: look.mobile ? 2 : 1,
        extraHTTPHeaders: { "cf-ipcountry": "US" },
      });
      if (as) await context.addCookies([{ name: "kp-dev-as", value: as, url: base }]);
      await context.addInitScript(watch);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      if (look.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: look.cpu });
      if (look.net)
        await cdp.send("Network.emulateNetworkConditions", {
          offline: false,
          latency: look.net.delay,
          downloadThroughput: look.net.down,
          uploadThroughput: look.net.up,
        });
      for (const visit of ["first", "second"]) {
        await page.goto(base + path, { waitUntil: "load", timeout: 60000 }).catch(() => {});
        await page
          .waitForFunction(() => window.__speed?.answers > 0, null, { timeout: 20000 })
          .catch(() => {});
        // the landscape comes after the page: give it its time, and no longer
        await page
          .waitForFunction(() => window.__speed?.scene > 0, null, { timeout: 4000 })
          .catch(() => {});
        await page.waitForTimeout(500);
        const seen = await page
          .evaluate(() => {
            const nav = performance.getEntriesByType("navigation")[0];
            const s = window.__speed;
            return {
              firstByte: nav.responseStart,
              seen: s.lcp,
              answers: s.answers,
              scene: s.scene,
              freeze: s.freeze,
            };
          })
          .catch(() => null);
        if (seen) runs[side][visit].push(seen);
      }
      await context.close();
    }
    for (const { side } of SIDES) {
      const row = { name, path, look: look.name, side };
      for (const visit of ["first", "second"]) {
        const seen = runs[side][visit];
        row[visit] = seen.length
          ? Object.fromEntries(
              Object.keys(seen[0]).map((k) => [k, Math.round(median(seen.map((r) => r[k])))])
            )
          : null;
      }
      rows.push(row);
      // one line each, so the numbers can be read from the run's log without downloading a file
      console.log(`speed ${JSON.stringify(row)}`);
    }
  }
}
await browser.close();
writeFileSync(out, JSON.stringify(rows, null, 2));
