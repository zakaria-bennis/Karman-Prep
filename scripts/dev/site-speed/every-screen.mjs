// Every screen of Karman (screens.mjs), opened as a person opens it, on one or more copies of the site side by side:
//
//   node scripts/dev/site-speed/every-screen.mjs --out table.json before=https://127.0.0.1:3443 after=https://127.0.0.1:3444
//     [--only website,student | "Home,Pricing"] [--looks phone,laptop] [--runs 3] [--lanes 2] [--still] [--press]
//     [--fill schoolClass=<id>,cohort=<id>,tutorStudent=<id>] [--reads http://127.0.0.1:54331 --servers 3101,3102]
//
// Serve each copy through front.mjs, which sends files the way the live site does. The phone has a processor slowed
// 4 times, 1.6 Mbps and 150 ms of delay; the laptop 40 Mbps and 20 ms. One round is a first visit with nothing kept,
// a scroll down the page, a press on up to five controls, and a second visit with the files kept. For each:
//   first     the first words or picture            largest   the largest thing on the first screen
//   jump      layout shift nobody asked for         works     the page's own code runs, so a control answers
//   press     the slowest press to next picture       scrolling, moving   the longest pause in a scroll, after a press
//   answer    the same press without the drawing, which a computer without a graphics card does slowly
//   KB, JS, pictures, requests                      reads, in a row   database reads, and how many wait for another
// Middle of the runs, with the lowest and highest. There is no graphics card here: the live places are drawn by the
// processor (or, with --still, not at all), so a pause is counted from the page's own work (long tasks), not frames.
import { chromium } from "playwright";
import { X509Certificate, createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chosen } from "./screens.mjs";

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i > -1 ? args[i + 1] : fallback;
};
const SIDES = args
  .filter((a) => /^\w+=https?:/.test(a))
  .map((a) => ({ side: a.slice(0, a.indexOf("=")), base: a.slice(a.indexOf("=") + 1) }));
if (!SIDES.length) throw new Error("name at least one copy: before=https://127.0.0.1:3443");
const screens = chosen(arg("only", ""), arg("fill", ""));
const RUNS = Number(arg("runs", "3"));
const LOOKS = {
  phone: {
    cpu: 4,
    net: { latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 },
    context: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    },
  },
  laptop: {
    cpu: 1,
    net: { latency: 20, downloadThroughput: 5_000_000, uploadThroughput: 1_250_000 },
    context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  },
};
const STILL = args.includes("--still");
/** Only the first visit, its scroll and its presses. */
const PRESS_ONLY = args.includes("--press");
/** How long the rest of a page's files may come after the page itself. */
const WAIT = Number(arg("wait", "9000"));
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

/** Runs in the page before anything else. */
function watch(card) {
  // the portals' live place keeps to its photograph in a browser driven by a test, unless asked (lib/places/stage.ts)
  if (card) window.kpPlaceInTests = true;
  if (card)
    for (const gl of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const real = gl.prototype.getParameter;
      gl.prototype.getParameter = function (n) {
        return n === 37446 ? "a card" : real.call(this, n);
      };
    }
  const m = (window.__m = {
    largest: 0,
    what: "",
    jump: 0,
    works: 0,
    press: 0,
    answer: 0,
    busy: 0,
  });
  Object.assign(m, { phase: "open", longest: { open: 0, scroll: 0, move: 0 }, jumps: [] });
  const see = (type, fn, more) =>
    new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({
      type,
      buffered: true,
      ...more,
    });
  const named = (el) =>
    `${el?.tagName ?? ""}.${String(el?.className?.baseVal ?? el?.className ?? "").slice(0, 60)}`;
  see("largest-contentful-paint", (e) => {
    m.largest = e.startTime;
    m.what = `${named(e.element)} ${e.url.split("/").slice(3).join("/")}`.trim();
  });
  see("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    m.jump += e.value;
    m.jumps.push([Math.round(e.startTime), +e.value.toFixed(4), named(e.sources?.[0]?.node)]);
  });
  see("longtask", (e) => {
    m.busy += Math.max(0, e.duration - 50);
    m.longest[m.phase] = Math.max(m.longest[m.phase], e.duration);
  });
  see("event", (e) => m.phase === "move" && (m.press = Math.max(m.press, e.duration)), {
    durationThreshold: 16,
  });
  // a press without the drawing: from the finger to the moment the page has laid out its answer
  for (const type of ["pointerdown", "pointerup", "click"])
    addEventListener(
      type,
      (e) =>
        m.phase === "move" &&
        requestAnimationFrame(() => {
          const { port1, port2 } = new MessageChannel();
          port1.onmessage = () => (m.answer = Math.max(m.answer, performance.now() - e.timeStamp));
          port2.postMessage(0);
        }),
      { capture: true, passive: true }
    );
  const tick = setInterval(() => {
    for (const el of document.querySelectorAll("button, a[href], input"))
      if (Object.keys(el).some((k) => k.startsWith("__reactProps"))) {
        m.works = performance.now();
        clearInterval(tick);
        return;
      }
  }, 25);
}

/** The controls a person presses first and that stay on the page: the menu, two other tabs, the first button. */
const CONTROLS = [
  ".hd .menu:visible, .theme:visible",
  "nav button:visible:not([aria-current]):not([aria-selected=true])",
  "nav button:visible:not([aria-current]):not([aria-selected=true]) >> nth=1",
  "main button:visible:enabled, header button:visible",
  ".kp-shell nav a:visible:not([aria-current])",
];
/** A first visit is welcomed by a card or a tour over the whole screen: a press lands on that until it is closed. */
const CLOSE_WELCOME = /^(skip|skip tour|i'll look around myself|not now|got it|close)$/i;

/** Press each control and keep the slowest answer. A press that never landed is null, never 0: it is not fast. */
async function pressAll(page, look) {
  const act = look === "phone" ? "tap" : "click";
  const welcome = page.getByRole("button", { name: CLOSE_WELCOME }).first();
  if (await welcome.isVisible().catch(() => false)) {
    await welcome[act]({ timeout: 2500 }).catch(() => {});
    await page.waitForTimeout(1200);
  }
  const presses = [];
  for (const which of CONTROLS) {
    const control = page.locator(which).first();
    if (!(await control.count())) continue;
    const name = await control
      .evaluate((el) => el.getAttribute("aria-label") || el.textContent.trim().slice(0, 40))
      .catch(() => "");
    await page.evaluate(() => Object.assign(window.__m, { press: 0, answer: 0, landed: 0 }));
    await page.evaluate(() => {
      window.__m.longest.move = 0;
      addEventListener("click", () => (window.__m.landed = 1), { capture: true, once: true });
    });
    const went = await control[act]({ timeout: 2500 }).then(
      () => true,
      () => false
    );
    await page.waitForTimeout(1200);
    const seen = await page.evaluate(() => window.__m).catch(() => null);
    if (went && seen?.landed)
      presses.push({ name, press: seen.press, answer: seen.answer, moving: seen.longest.move });
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(300);
  }
  return presses;
}

async function open(context, look, url, act) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: LOOKS[look].cpu });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...LOOKS[look].net });
  const files = new Map();
  let last = Date.now();
  cdp.on("Network.requestWillBeSent", ({ requestId, request, type, timestamp }) => {
    if (/^(data|blob):/.test(request.url) || type === "WebSocket") return;
    last = Date.now();
    files.set(requestId, { url: new URL(request.url).pathname, type, at: timestamp, bytes: 0 });
  });
  cdp.on("Network.loadingFailed", ({ requestId, timestamp }) => {
    const f = files.get(requestId);
    if (f) f.end = timestamp;
  });
  cdp.on("Network.requestServedFromCache", ({ requestId }) => {
    const f = files.get(requestId);
    if (f) f.kept = true;
  });
  cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength, timestamp }) => {
    last = Date.now();
    const f = files.get(requestId);
    if (f) Object.assign(f, { bytes: encodedDataLength, end: timestamp });
  });
  await page.addInitScript(watch, !STILL);
  const answer = await page.goto(url, { waitUntil: "load", timeout: 60_000 }).catch((e) => {
    const open = [...files.values()].filter((f) => !f.end).map((f) => f.url);
    throw new Error(
      `${e.message.split("\n")[0]} still waiting for: ${open.join(" ") || "nothing"}`
    );
  });
  const from = Date.now();
  const busy = () => [...files.values()].some((f) => !f.end) || Date.now() - last < 1000;
  while (Date.now() - from < WAIT && busy()) await page.waitForTimeout(100);
  const first = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const { largest, what, jump, works, busy, longest, jumps } = window.__m;
    return {
      server: nav.responseStart - nav.requestStart,
      first: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
      ...{ largest, what, jump, works, busy, opening: longest.open, jumps },
    };
  });
  const list = [...files.values()].filter((f) => !f.kept);
  const start = Math.min(...[...files.values()].map((f) => f.at));
  const kb = (of) => list.filter(of).reduce((sum, f) => sum + f.bytes, 0) / 1024;
  const out = {
    ...first,
    status: answer?.status() ?? 0,
    landed: new URL(page.url()).pathname,
    kb: kb(() => true),
    js: kb((f) => f.type === "Script" || /\.js$/.test(f.url)),
    pictures: kb((f) => f.type === "Image" || /\.(webp|avif|png|jpe?g|svg)$/.test(f.url)),
    fonts: kb((f) => f.type === "Font"),
    requests: list.length,
    files: list.map((f) => [
      f.url,
      Math.round((f.at - start) * 1000),
      Math.round(((f.end ?? f.at) - start) * 1000),
      Math.round(f.bytes / 1024),
    ]),
  };
  if (act) {
    await page.evaluate(async () => {
      window.__m.phase = "scroll";
      const end = Math.min(document.documentElement.scrollHeight - innerHeight, 6000);
      for (let i = 1; i <= 60; i++) {
        window.scrollTo(0, (end * i) / 60);
        await new Promise((done) => requestAnimationFrame(done));
      }
      window.scrollTo(0, 0);
      await new Promise((done) => setTimeout(done, 300));
      window.__m.phase = "move";
    });
    out.scrolling = await page.evaluate(() => window.__m.longest.scroll).catch(() => 0);
    out.presses = await pressAll(page, look);
    const worst = (of) => (out.presses.length ? Math.max(...out.presses.map((p) => p[of])) : null);
    Object.assign(out, { press: worst("press"), answer: worst("answer"), moving: worst("moving") });
  }
  await page.close();
  return out;
}

const HOLD = ["__clerk_db_jwt=none", "__client_uat=0"];
async function round(browser, look, base, screen) {
  const context = await browser.newContext({
    ...LOOKS[look].context,
    colorScheme: "dark",
    serviceWorkers: "block",
    extraHTTPHeaders: { "cf-ipcountry": "US" },
  });
  try {
    const pairs = [...HOLD, ...(screen.as ? [`kp-dev-as=${screen.as}`] : [])];
    await context.addCookies(
      pairs.map((pair) => ({ name: pair.split("=")[0], value: pair.split("=")[1], url: base }))
    );
    const cold = await open(context, look, base + screen.path, true);
    const warm = PRESS_ONLY ? cold : await open(context, look, base + screen.path, false);
    return { cold, warm };
  } finally {
    await context.close();
  }
}

/** The reads of one visit, and the longest line of reads that each began after another had ended. */
async function readsOf(base, screen) {
  const door = arg("reads", "");
  if (!door || !screen.as) return {};
  const ask = () => fetch(`${door}/__reads`).then((r) => r.json());
  // straight to the server behind the front (--servers, in the order of the copies): fetch() here does not know the
  // front's certificate
  const port = arg("servers", "").split(",")[SIDES.findIndex((s) => s.base === base)];
  const direct = port ? `http://127.0.0.1:${port}` : base;
  const visit = () =>
    fetch(direct + screen.path, { headers: { cookie: `kp-dev-as=${screen.as}` } }).then((r) =>
      r.text()
    );
  await visit();
  await ask();
  const at = performance.now();
  await visit();
  const server = performance.now() - at;
  const reads = (await ask()).filter((r) => r.end).sort((a, b) => a.end - b.end);
  const depth = [];
  reads.forEach((r, i) => {
    depth[i] = 1;
    for (let j = 0; j < i; j++)
      if (reads[j].end <= r.at) depth[i] = Math.max(depth[i], depth[j] + 1);
  });
  return { reads: reads.length, inRow: Math.max(0, ...depth), page: Math.round(server) };
}

const NUMBERS =
  "server first largest jump works press answer scrolling moving opening busy kb js pictures fonts requests";
/** The front's own certificate, trusted by name: with errors merely ignored the browser would keep no file for a
 *  second visit. */
const CERT = join(tmpdir(), "karman-front", "cert.pem");
const trust = () => {
  if (!existsSync(CERT)) return [];
  const key = new X509Certificate(readFileSync(CERT)).publicKey;
  const spki = key.export({ type: "spki", format: "der" });
  return [
    `--ignore-certificate-errors-spki-list=${createHash("sha256").update(spki).digest("base64")}`,
  ];
};
const CLOUD = "/opt/pw-browsers/chromium";
const launch = () =>
  chromium.launch({
    ...(existsSync(CLOUD) ? { executablePath: CLOUD } : { channel: "chrome" }),
    args: [
      ...(STILL ? ["--disable-gpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
      ...trust(),
      // nothing outside this computer is asked for
      "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
      "--no-proxy-server",
    ],
  });
const looks = arg("looks", "phone,laptop").split(",");
const rows = [];
const out = arg("out", "every-screen.json");
for (const screen of screens)
  for (const { side, base } of SIDES)
    screen[side] = await readsOf(base, screen).catch((e) => ({ readsFailed: e.message }));
const jobs = looks.flatMap((look) => screens.map((screen) => ({ look, screen })));
async function lane() {
  const browser = await launch();
  for (let job; (job = jobs.shift()); ) {
    const { look, screen } = job;
    const runs = Object.fromEntries(SIDES.map(({ side }) => [side, []]));
    for (let i = 0; i < RUNS; i++)
      for (const { side, base } of i % 2 ? [...SIDES].reverse() : SIDES) {
        const seen = await round(browser, look, base, screen).catch((e) =>
          console.error(
            `${look} ${screen.area} ${screen.name} ${side}: ${e.message.split("\n")[0]}`
          )
        );
        if (seen) runs[side].push(seen);
      }
    for (const { side } of SIDES) {
      if (!runs[side].length) continue;
      const row = { look, ...screen, side, ...screen[side] };
      for (const { side: other } of SIDES) delete row[other];
      for (const visit of ["cold", "warm"]) {
        const list = runs[side].map((r) => r[visit]);
        const middle = [...list].sort((a, b) => a.largest - b.largest)[list.length >> 1];
        row[visit] = { ...middle };
        for (const n of NUMBERS.split(" ")) {
          const all = list.map((r) => r[n] ?? null).filter((v) => v !== null);
          const fix = (v) => (n === "jump" ? +v.toFixed(4) : Math.round(v));
          row[visit][n] = all.length
            ? [median(all), Math.min(...all), Math.max(...all)].map(fix)
            : ["none", "none", "none"];
        }
      }
      rows.push(row);
      const { cold: c, warm: w } = row;
      const show = NUMBERS.split(" ").map((n) => `${n} ${c[n][0]}`);
      console.log(
        `${look} ${screen.area}: ${screen.name} [${side}] ${c.status} ${show.join(" | ")} | again: largest ${w.largest[0]}, kb ${w.kb[0]} | ${c.what}`
      );
      writeFileSync(out, JSON.stringify(rows));
    }
  }
  await browser.close();
}
await Promise.all(Array.from({ length: Number(arg("lanes", "2")) }, lane));
