// How fast the public website, the sign-up questions and the sign-in pages open and answer, for one or more copies of
// the site side by side (production builds, `next build` and `next start` with the same KP_BUILD_ID):
//
//   node scripts/dev/site-speed/measure.mjs --out before-after.json main=http://127.0.0.1:3401 new=http://127.0.0.1:3402
//     [--pages /,/program] [--runs 5] [--looks phone,laptop] [--lanes 2] [--still] [--real] [--light] [--cover]
//     [--wait 9000]   how long the page's later files may take; --cover adds how much of its JavaScript went unused
//
// The copies are visited in turn, so a busy moment on this computer cannot pass for a change. Each load is a first
// visit, with nothing kept. Medians. `phone`: 390 wide, 1.6 Mbps with 150 ms of delay, processor slowed 4 times.
// `laptop`: 1440 wide, 40 Mbps with 20 ms. Nothing outside the copies is asked for.
//
// A computer with no graphics card: the site then shows its photograph and never fetches the live valley, which every
// real phone does. So the browser says it has a card, and the valley is fetched and drawn in software (slowly: do not
// read smoothness from it). --still leaves the card out. --real opens a window in Chrome on a computer that has one.
import { chromium } from "playwright";
import { existsSync, writeFileSync } from "node:fs";
import { publicPages } from "../public-pages.mjs";

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i > -1 ? args[i + 1] : fallback;
};
const has = (name) => args.includes(`--${name}`);
const SIDES = args
  .filter((a) => /^\w+=http/.test(a))
  .map((a) => ({ side: a.slice(0, a.indexOf("=")), base: a.slice(a.indexOf("=") + 1) }));
if (!SIDES.length) throw new Error("name at least one copy: main=http://127.0.0.1:3401");
const MORE = ["/onboarding", "/auth/sign-in", "/auth/sign-up", "/call", "/private-tutoring/start"];
const PAGES = arg("pages", "").split(",").filter(Boolean);
if (!PAGES.length) PAGES.push(...publicPages().filter((p) => p !== "/reserve"), ...MORE);
const RUNS = Number(arg("runs", "5"));
const LOOKS = {
  phone: {
    cpu: 4,
    net: { latency: 150, down: 1_600_000 / 8, up: 750_000 / 8 },
    context: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    },
  },
  laptop: {
    cpu: 1,
    net: { latency: 20, down: 40_000_000 / 8, up: 10_000_000 / 8 },
    context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  },
};
const looks = arg("looks", "phone,laptop").split(",");
/** How long after the page's own files the rest may come: the valley's 1.3 MB take a slow phone 7 s. */
const WAIT = Number(arg("wait", "9000"));
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Runs in the page before anything else: what is painted, when, and what holds it up. */
function watch(card) {
  if (card)
    for (const gl of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const real = gl.prototype.getParameter;
      gl.prototype.getParameter = function (n) {
        return n === 37446 ? "a card" : real.call(this, n);
      };
    }
  const m = (window.__m = { lcp: 0, what: "", cls: 0, long: 0, block: 0, longest: 0 });
  Object.assign(m, { h1: 0, answers: 0, scene: 0, press: 0, shifts: [] });
  const see = (type, fn, more) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({
        type,
        buffered: true,
        ...more,
      });
    } catch {
      // this browser does not report it
    }
  };
  see("largest-contentful-paint", (e) => {
    m.lcp = e.startTime;
    const el = e.element;
    m.what = `${el?.tagName ?? ""}.${el?.className?.baseVal ?? el?.className ?? ""} ${e.url.split("/").slice(3).join("/")}`;
  });
  see("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    m.cls += e.value;
    m.shifts.push([Math.round(e.startTime), +e.value.toFixed(4), e.sources?.[0]?.node?.className]);
  });
  see("longtask", (e) => {
    m.long++;
    m.block += Math.max(0, e.duration - 50);
    m.longest = Math.max(m.longest, e.duration);
  });
  see("event", (e) => (m.press = Math.max(m.press, m.pressing ? e.duration : 0)), {
    durationThreshold: 16,
  });
  const tick = setInterval(() => {
    const now = performance.now();
    if (!m.answers)
      for (const el of document.querySelectorAll("button, a[href], input, #ks"))
        if (Object.keys(el).some((k) => k.startsWith("__reactFiber"))) {
          m.answers = now;
          break;
        }
    // the headline stands: laid out, in its own face, and not see-through
    if (!m.h1) {
      const h = document.querySelector("h1");
      const box = h?.getBoundingClientRect();
      if (box?.width && performance.getEntriesByName("first-contentful-paint").length) {
        let seen = 1;
        for (let n = h.querySelector("span") ?? h; n && n !== document.body; n = n.parentElement)
          seen *= Number(getComputedStyle(n).opacity);
        if (seen > 0.9 && getComputedStyle(h).visibility === "visible") m.h1 = now;
      }
    }
    const ks = document.getElementById("ks");
    // the sign-in pages' scene is the cabin, which comes after the valley
    const cabin = document.querySelector("[data-visit]") ? ks?.dataset.cabin === "up" : true;
    if (!m.scene && cabin && (ks?.dataset.valley === "ready" || ks?.dataset.gallery === "ready"))
      m.scene = now;
    if (m.answers && m.h1 && m.scene) clearInterval(tick);
  }, 50);
}

async function visit(browser, look, base, path, cover) {
  const { cpu, net, context: shape } = LOOKS[look];
  const context = await browser.newContext({
    ...shape,
    colorScheme: has("light") ? "light" : "dark",
    extraHTTPHeaders: { "cf-ipcountry": "US" },
    serviceWorkers: "block",
  });
  // a copy on Clerk's test keys sends a new browser to Clerk and back first; the live site does not
  await context.addCookies(
    [
      ["__clerk_db_jwt", "none"],
      ["__client_uat", "0"],
    ].map(([name, value]) => ({ name, value, url: base }))
  );
  try {
    const page = await context.newPage();
    const { host } = new URL(base);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    // only the copies are asked, through the browser's own block list, so nothing slows the pages' own files
    await cdp.send("Network.setBlockedURLs", { urls: ["https://*"] });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: net.latency,
      downloadThroughput: net.down,
      uploadThroughput: net.up,
    });
    const files = new Map();
    let last = Date.now();
    cdp.on("Network.requestWillBeSent", ({ requestId, request, type, timestamp }) => {
      last = Date.now();
      if (request.url.includes(host))
        files.set(requestId, { url: request.url.split(host)[1], type, at: timestamp, bytes: 0 });
    });
    cdp.on("Network.loadingFailed", ({ requestId, timestamp }) => {
      const f = files.get(requestId);
      if (f) f.end = timestamp;
    });
    cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength, timestamp }) => {
      last = Date.now();
      const f = files.get(requestId);
      if (f) Object.assign(f, { bytes: encodedDataLength, end: timestamp });
    });
    await page.addInitScript(watch, !has("still") && !has("real"));
    if (cover) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.startPreciseCoverage", { callCount: false, detailed: true });
    }
    await page.goto(base + path, { waitUntil: "load", timeout: 60_000 });
    const from = Date.now();
    const busy = () => [...files.values()].some((f) => !f.end) || Date.now() - last < 1200;
    while (Date.now() - from < WAIT && busy()) await page.waitForTimeout(100);
    // a press, on the busiest button of the top bar
    const button = page.locator(".hd .menu:visible, .theme:visible, main button:visible").first();
    if (await button.count()) {
      await page.evaluate(() => (window.__m.pressing = true));
      await button[look === "phone" ? "tap" : "click"]({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(400);
    }
    const m = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      return {
        ...window.__m,
        server: nav.responseStart - nav.requestStart,
        load: nav.loadEventEnd,
        fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
      };
    });
    const list = [...files.values()];
    const start = Math.min(...list.map((f) => f.at));
    const sum = (of) => list.filter(of).reduce((a, f) => a + f.bytes, 0) / 1024;
    const js = (f) => f.type === "Script" || /\.js(\?|$)/.test(f.url);
    const out = {
      ...m,
      kb: sum(() => true),
      requests: list.length,
      js: sum(js),
      /** what the page asked for before its main picture stood */
      kbFirst: sum((f) => (f.end - start) * 1000 <= m.lcp),
      files: list.map((f) => [
        f.url,
        Math.round((f.at - start) * 1000),
        Math.round(((f.end ?? f.at) - start) * 1000),
        Math.round(f.bytes / 1024),
      ]),
    };
    if (cover) {
      const { result } = await cdp.send("Profiler.takePreciseCoverage");
      let all = 0;
      let unused = 0;
      for (const { url, functions } of result) {
        if (!url.includes("/_next/")) continue;
        const size = Math.max(...functions.flatMap((f) => f.ranges.map((r) => r.endOffset)));
        const used = new Uint8Array(size);
        for (const f of functions)
          for (const r of f.ranges) used.fill(r.count ? 1 : 0, r.startOffset, r.endOffset);
        all += size;
        unused += used.reduce((a, b) => a + (b ? 0 : 1), 0);
      }
      out.unused = Math.round((100 * unused) / (all || 1));
    }
    return out;
  } finally {
    await context.close();
  }
}

/** Where a cloud session keeps its browser; any other computer uses its own Chrome. */
const CLOUD = "/opt/pw-browsers/chromium";
const launch = () =>
  chromium.launch(
    has("real")
      ? { channel: "chrome", headless: false }
      : {
          ...(existsSync(CLOUD) ? { executablePath: CLOUD } : { channel: "chrome" }),
          args: has("still") ? [] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        }
  );
const jobs = looks.flatMap((look) => PAGES.map((path) => ({ look, path })));
const rows = [];
const NUMBERS =
  "server fcp h1 lcp answers scene cls long block longest press kb kbFirst requests js";
async function lane() {
  const browser = await launch();
  for (let job; (job = jobs.shift()); ) {
    const runs = Object.fromEntries(SIDES.map(({ side }) => [side, []]));
    const unused = {};
    for (let i = 0; i < RUNS; i++)
      for (const { side, base } of i % 2 ? [...SIDES].reverse() : SIDES) {
        const seen = await visit(browser, job.look, base, job.path).catch((e) => {
          console.error(`${job.look} ${job.path} ${side}: ${e.message.split("\n")[0]}`);
        });
        if (seen) runs[side].push(seen);
      }
    for (const { side, base } of SIDES) {
      const list = runs[side];
      if (!list.length) continue;
      if (has("cover"))
        unused[side] = (await visit(browser, job.look, base, job.path, true)).unused;
      const row = { ...job, side, unused: unused[side] };
      for (const n of NUMBERS.split(" ")) {
        const v = median(list.map((r) => r[n]));
        row[n] = n === "cls" ? +v.toFixed(3) : Math.round(v);
      }
      row.lcps = list.map((r) => Math.round(r.lcp));
      const middle = [...list].sort((a, b) => a.lcp - b.lcp)[list.length >> 1];
      Object.assign(row, { what: middle.what, shifts: middle.shifts, files: middle.files });
      rows.push(row);
      const show = NUMBERS.split(" ").map((n) => `${n} ${row[n]}`);
      console.log(`${job.look} ${job.path} [${side}] ${show.join(" | ")} | ${row.what}`);
    }
  }
  await browser.close();
}
await Promise.all(Array.from({ length: Number(arg("lanes", "2")) }, lane));
writeFileSync(arg("out", "site-speed.json"), JSON.stringify(rows, null, 1));
