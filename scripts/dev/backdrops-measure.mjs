// Frame timing and memory for the background options round (/dev/backdrops, 2026-12-05).
// Opens each page at phone size (390x844, 3x pixels, touch) with the CPU slowed 4x, waits 3 s, then
// times every frame the page paints for 10 s (requestAnimationFrame gaps), and reads the JavaScript
// memory still in use at 30 s (after a garbage collection) and the backdrop's own canvas memory. Prints one JSON line per page.
//
//   node scripts/dev/backdrops-measure.mjs --base http://localhost:3463 --urls "<url>,<url>"
//
// What this does not show: a phone's GPU. The CPU is slowed, the GPU is this Mac's, so a shader that is
// cheap here can still be slow on an old phone. Read the shader numbers as a floor, not a promise.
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
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    colorScheme: "dark",
  });
  const page = await ctx.newPage();
  /* local dev talks to the live database: send nothing that could write to it */
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort()
  );
  await page.addInitScript(() => {
    try {
      localStorage.setItem("karman-site-theme", "dark");
      sessionStorage.setItem("karman:claim-seen", "1");
    } catch {}
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  for (let tries = 0; ; tries++) {
    try {
      await page.goto(base + url, { waitUntil: "load", timeout: 300000 });
      break;
    } catch (e) {
      if (tries > 18) throw e;
      await page.waitForTimeout(10000);
    }
  }
  await page.waitForTimeout(2000);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.waitForTimeout(3000);
  const frames = await page.evaluate(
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
  await page.waitForTimeout(30000 - 15000);
  /* memory that stays: let the browser clear what is no longer used first */
  await cdp.send("HeapProfiler.collectGarbage");
  const { metrics } = await cdp.send("Performance.getMetrics");
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  const canvasBytes = await page.evaluate(() =>
    [...document.querySelectorAll("canvas")]
      .filter((c) => c.width * c.height > 1)
      .reduce((s, c) => s + c.width * c.height * 4, 0)
  );
  frames.sort((a, b) => a - b);
  const avg = frames.reduce((s, x) => s + x, 0) / frames.length;
  const p95 = frames[Math.floor(frames.length * 0.95)];
  const worst = frames[frames.length - 1];
  const slow = frames.filter((x) => x > 1000 / 30).length;
  console.log(
    JSON.stringify({
      url,
      frames: frames.length,
      avgMs: +avg.toFixed(1),
      p95Ms: +p95.toFixed(1),
      worstMs: +worst.toFixed(1),
      over33ms: slow,
      jsHeapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1),
      canvasMB: +(canvasBytes / 1048576).toFixed(1),
      domNodes: m.Nodes,
    })
  );
  await ctx.close();
}
await browser.close();
