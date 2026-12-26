// How fast the public pages open and answer in the three browser engines (Chromium, WebKit, Firefox), on a
// production build. Run by speed-browsers.yml. For each page, the middle of three first visits:
//   ttfb   the server's first byte                       fcp   the first words or picture
//   lcp    the largest thing on the first screen (where the engine reports it)
//   ready  the page's own code has taken over, so the menu works
//   menu   a press on the menu button, until the menu is on screen
//   long   the longest single stretch the browser was busy, seen from a 16 ms clock while the page loads
// No engine but Chromium can be slowed down, so nothing here is slowed: read it as one engine beside another,
// not as a phone. Each page is opened twice over: as it is, and "still", with the live valley's file held back so only
// its photograph shows. WebKit hides the name of the graphics chip, so on a computer without one it draws the valley
// on the main processor; "still" is then the page's own speed. WebKit on Linux is the engine under Safari, not Safari: no iPhone and no graphics chip here.
// Usage: node tests/evidence/speed-browsers.mjs <base url> <chromium|webkit|firefox> [page,page,...]
import * as playwright from "@playwright/test";

const [
  base = "http://localhost:3100",
  name = "webkit",
  list = "/,/pricing,/program,/faq,/onboarding",
] = process.argv.slice(2);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const RUNS = 3;

function watch() {
  const m = (window.__speed = { lcp: 0, ready: 0, busy: 0 });
  try {
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (m.lcp = e.startTime))).observe({
      type: "largest-contentful-paint",
      buffered: true,
    });
  } catch {
    // this engine does not report it
  }
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    m.busy = Math.max(m.busy, now - last - 16);
    last = now;
    // React marks each element it has taken over
    const button = document.querySelector(".hd .menu, main button");
    if (!m.ready && button && Object.keys(button).some((k) => k.startsWith("__reactProps")))
      m.ready = now;
  }, 16);
}

const browser = await playwright[name].launch();
const cases = list.split(",").flatMap((path) => [
  { path, still: false },
  { path, still: true },
]);
for (const { path, still } of cases) {
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 };
    const context = await browser.newContext({
      ...phone,
      ...(name === "firefox" ? {} : { isMobile: true }),
      extraHTTPHeaders: { "cf-ipcountry": "US" },
    });
    await context.addInitScript(watch);
    if (still) await context.route("**/valley/height.bin", (route) => route.abort());
    const page = await context.newPage();
    await page.goto(base + path, { waitUntil: "load" });
    await page
      .waitForFunction(() => window.__speed.ready > 0, null, { timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(1500);
    const seen = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const fcp = performance.getEntriesByName("first-contentful-paint")[0];
      const { lcp, ready, busy } = window.__speed;
      return { ttfb: nav.responseStart, fcp: fcp?.startTime ?? 0, lcp, ready, long: busy };
    });
    const menu = await page.evaluate(async () => {
      const button = document.querySelector(".hd .menu");
      if (!button) return 0;
      const at = performance.now();
      button.click();
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      return document.querySelector("#menu")?.hidden === false ? performance.now() - at : -1;
    });
    runs.push({ ...seen, menu });
    await context.close();
  }
  const mid = Object.fromEntries(
    Object.keys(runs[0]).map((k) => [k, Math.round(median(runs.map((r) => r[k])))])
  );
  // a notice, so the numbers can be read from the run without downloading a file
  console.log(
    `::notice title=speed ${name} ${path}${still ? " still" : ""}::${JSON.stringify(mid)}`
  );
}
await browser.close();
