// Frame timing and memory for the scroll-driven descent (/dev/descent, 2026-12-06), on a slowed phone.
// Opens each page at phone size (390x844, 3x pixels, touch) with the CPU slowed 4x from the start, so the
// painting time is a slow phone's too. When every layer is painted it scrolls the whole page with touch
// swipes for about 10 s while timing every frame the page paints (requestAnimationFrame gaps), then reads
// the JavaScript memory still in use (after a garbage collection) and the descent's canvas memory.
// Prints one JSON line per page.
//
//   node scripts/dev/descent-measure.mjs --base http://localhost:3463 --urls "<url>,<url>"
//
// What this does not show: a phone's GPU. The CPU is slowed, the GPU is this Mac's. And the layers'
// movement runs on the compositor where the browser can, so the frame gaps here are the page's own
// thread: read them as "does the page stay free while scrolling", not as a picture of a real phone.
import { chromium } from "playwright";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3463");
const urls = arg("urls", "").split(",").filter(Boolean);
const gpu = ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ channel: "chrome", args: gpu });

for (const url of urls) {
  const mode = url.includes("mode=light") ? "light" : "dark";
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: mode,
  });
  const page = await ctx.newPage();
  /* local dev talks to the live database: send nothing that could write to it */
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort()
  );
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem("karman:claim-seen", "1");
    } catch {}
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  // warm the dev server's compile first, unthrottled, so the slowed load times the page, not the build
  for (let tries = 0; ; tries++) {
    try {
      await page.goto(base + url, { waitUntil: "load", timeout: 300000 });
      break;
    } catch (e) {
      if (tries > 18) throw e;
      await page.waitForTimeout(10000);
    }
  }
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(base + url, { waitUntil: "load", timeout: 300000 });
  await page.waitForSelector(".ds-stage[data-painted]", { state: "attached", timeout: 180000 });
  const paintMs = +(await page.$eval(".ds-stage", (e) => e.getAttribute("data-painted")));
  const driver = await page.$eval(
    ".ds-stage",
    (e) => e.getAttribute("data-driver") ?? "none (at rest)"
  );
  await page.waitForTimeout(1500);
  const timing = page.evaluate(
    () =>
      new Promise((done) => {
        const gaps = [];
        let last = performance.now();
        const end = last + 10000;
        const tick = (now) => {
          gaps.push(now - last);
          last = now;
          if (now < end) requestAnimationFrame(tick);
          else done(gaps);
        };
        requestAnimationFrame(tick);
      })
  );
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const t0 = Date.now();
  if (total > 0) {
    for (let i = 0; Date.now() - t0 < 9500; i++) {
      await cdp
        .send("Input.synthesizeScrollGesture", {
          x: 195,
          y: 640,
          yDistance: i % 12 < 9 ? -420 : 420,
          speed: 1400,
          gestureSourceType: "touch",
          preventFling: true,
        })
        .catch(() => {});
    }
  }
  const frames = await timing;
  await cdp.send("HeapProfiler.collectGarbage");
  const { metrics } = await cdp.send("Performance.getMetrics");
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  const canvasBytes = await page.evaluate(() =>
    [...document.querySelectorAll(".ds-stage canvas")].reduce(
      (s, c) => s + c.width * c.height * 4,
      0
    )
  );
  const reached = await page.evaluate(() => scrollY);
  frames.sort((a, b) => a - b);
  const avg = frames.reduce((s, x) => s + x, 0) / frames.length;
  console.log(
    JSON.stringify({
      url,
      driver,
      paintMs,
      frames: frames.length,
      avgMs: +avg.toFixed(1),
      p95Ms: +frames[Math.floor(frames.length * 0.95)].toFixed(1),
      worstMs: +frames[frames.length - 1].toFixed(1),
      over33ms: frames.filter((x) => x > 1000 / 30).length,
      scrolledPx: Math.round(reached),
      jsHeapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1),
      canvasMB: +(canvasBytes / 1048576).toFixed(1),
    })
  );
  await ctx.close();
}
await browser.close();
