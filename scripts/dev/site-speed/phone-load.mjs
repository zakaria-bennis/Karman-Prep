// What a person with a slow phone sees while a page of Karman loads, and the limits it must keep:
//
//   node scripts/dev/site-speed/phone-load.mjs --out looks before=https://127.0.0.1:3443 after=https://127.0.0.1:3444
//     [--only website,student | "Home,Pricing"] [--runs 3] [--lanes 2] [--film] [--light] [--check] [--fill ...] [--first] [--paced]
//
// Serve each copy through front.mjs, which sends files the way the live site does (with --line 200, and --paced here). The phone of the founder's rules
// (January 1, 2027): 390 by 664, 1.6 Mbps with 150 ms of delay, a processor slowed 4 times, nothing kept. Then the same
// page again with its files kept. Medians of the runs, for each:
//   main      the main picture or words (limit 2500 ms)      jump      what moved by itself (limit 0.1)
//   blocked   how long the page could not answer (200 ms)    whole     everything on the first screen stands, and stays
//   frame     the first thing on the screen                  works     a press is answered
//   words     the page's own words can be read: most of what the first screen will say is there
//   emptied   how long the page lost its words again after they could be read (0 ms, in the worst of the runs: a page
//             taken off the screen while its code arrives does so in some visits only, and a median never shows it)
//   KB, and of them script, pictures, fonts
// `whole` is the one a person feels: until then the page is half there. It is the last moment a word in sight appeared,
// changed or moved. Clocks and typed greetings are left out (data-live, role=timer, aria-live).
//
// The Challenge opens by itself over a student's first page of the day. That page is measured with --first; without it
// the day's card has been seen already, as on every later visit.
//
// --film keeps the picture at 0.5, 1, 1.5, 2, 3, 4, 5, 6 and 8 seconds of one visit as NAME-SIDE.jpg, side by side.
// --check fails when a screen is over its limit in phone-limits.json, which gives the reason where one is higher.
import { chromium } from "playwright";
import { X509Certificate, createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chosen } from "./screens.mjs";

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i > -1 ? args[i + 1] : fallback;
};
const has = (name) => args.includes(`--${name}`);
const SIDES = args
  .filter((a) => /^\w+=https?:/.test(a))
  .map((a) => ({ side: a.slice(0, a.indexOf("=")), base: a.slice(a.indexOf("=") + 1) }));
if (!SIDES.length) throw new Error("name at least one copy: before=https://127.0.0.1:3443");
const screens = chosen(arg("only", ""), arg("fill", ""));
const RUNS = Number(arg("runs", "3"));
const OUT = arg("out", "phone-load");
mkdirSync(OUT, { recursive: true });
const NET = {
  offline: false,
  latency: 150,
  downloadThroughput: has("paced") ? -1 : 200_000,
  uploadThroughput: 90_000,
};
const SECONDS = [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8];
const SIZE = { width: 390, height: 664 };
/** The page is left alone once nothing new has come for this long, and never longer than MOST. */
const QUIET = 1500;
const MOST = 14_000;

/** Runs in the page before anything else. */
function watch(seen) {
  if (seen)
    try {
      const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
      localStorage.setItem("kp-challenge-day", day);
    } catch {
      // a page without storage has no card either
    }
  const m = (window.__load = { main: 0, what: "", jump: 0, blocked: 0, works: 0, jumps: [] });
  Object.assign(m, { whole: 0, words: 0, said: [], changed: [], tasks: [] });
  const see = (type, fn) =>
    new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true });
  const named = (el) =>
    `${el?.tagName ?? ""}.${String(el?.className?.baseVal ?? el?.className ?? "").slice(0, 60)}`;
  see("largest-contentful-paint", (e) => {
    m.main = e.startTime;
    m.what = `${named(e.element)} ${e.url.split("/").slice(3).join("/")}`.trim();
  });
  see("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    m.jump += e.value;
    for (const s of e.sources ?? [])
      m.jumps.push([Math.round(e.startTime), +e.value.toFixed(4), named(s.node)]);
  });
  see("longtask", (e) => {
    m.blocked += Math.max(0, e.duration - 50);
    m.tasks.push([Math.round(e.startTime), Math.round(e.duration)]);
  });
  // every word in sight, where it stands: when it last changed is when the screen was whole
  const LIVE = "[data-live],[role=timer],[aria-live],[role=status],time,canvas,script,style";
  let before = "";
  const words = () => {
    const out = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const text = n.nodeValue.trim();
      const el = n.parentElement;
      if (!text || !el || /^[\d:\s]+$/.test(text) || el.closest(LIVE)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const box = range.getBoundingClientRect();
      if (!box.width || box.bottom < 0 || box.top > innerHeight || box.right < 0) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      out.push(`${text}@${Math.round(box.top / 4)}`);
    }
    return out.join("|");
  };
  const look = () => {
    if (document.body) {
      const now = words();
      if (now !== before) {
        m.whole = performance.now();
        // how much the page itself says by now, its menu left out

        const own = (document.querySelector("main") ?? document.body).innerText.length;
        m.said.push([Math.round(m.whole), own]);
        const was = new Set(before.split("|"));
        m.changed.push([
          Math.round(m.whole),
          now
            .split("|")
            .filter((w) => !was.has(w))
            .slice(0, 4)
            .join(" | ")
            .slice(0, 160),
        ]);
        before = now;
      }
      if (!m.works)
        for (const el of document.querySelectorAll("button, a[href], input"))
          if (Object.keys(el).some((k) => k.startsWith("__reactProps"))) {
            m.works = performance.now();
            break;
          }
    }
    setTimeout(look, 120);
  };
  look();
}

async function open(context, url, film) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.emulateNetworkConditions", NET);
  const files = new Map();
  let last = Date.now();
  cdp.on("Network.requestWillBeSent", ({ requestId, request, type, timestamp }) => {
    if (/^(data|blob):/.test(request.url) || type === "WebSocket") return;
    last = Date.now();
    const { pathname, search } = new URL(request.url);
    files.set(requestId, {
      url: pathname + (type === "Document" ? search : ""),
      type,
      at: timestamp,
    });
  });
  const set = (id, more) => files.has(id) && Object.assign(files.get(id), more);
  cdp.on("Network.requestServedFromCache", ({ requestId }) => set(requestId, { kept: true }));
  cdp.on("Network.loadingFailed", ({ requestId, timestamp }) => set(requestId, { end: timestamp }));
  cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength, timestamp }) => {
    last = Date.now();
    set(requestId, { bytes: encodedDataLength, end: timestamp });
  });
  const frames = [];
  let started = 0;
  if (film) {
    cdp.on("Page.screencastFrame", ({ data, sessionId, metadata }) => {
      frames.push([metadata.timestamp, data]);
      cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 });
    started = Date.now() / 1000;
    await page.addInitScript(watch, !has("first"));
  } else await page.addInitScript(watch, !has("first"));
  const answer = await page.goto(url, { waitUntil: "commit", timeout: 60_000 });
  const from = Date.now();
  const busy = () => [...files.values()].some((f) => !f.end) || Date.now() - last < QUIET;
  while (Date.now() - from < (film ? 8200 : MOST) && (film || busy()))
    await page.waitForTimeout(100);
  if (film) {
    await page.close();
    const first = [...files.values()][0]?.at;
    return { frames, started, first };
  }
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => ({
    ...window.__load,
    frame: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0,
  }));
  const list = [...files.values()].filter((f) => !f.kept);
  const most = Math.max(0, ...seen.said.map(([, n]) => n));
  seen.words = seen.said.find(([, n]) => n >= most * 0.6)?.[0] ?? 0;
  seen.emptied = 0;
  seen.said.forEach(([at, n], i) => {
    if (at > seen.words && n < most / 2) seen.emptied += (seen.said[i + 1]?.[0] ?? at) - at;
  });
  const start = Math.min(...[...files.values()].map((f) => f.at));
  const kb = (of) => list.filter(of).reduce((sum, f) => sum + (f.bytes ?? 0), 0) / 1024;
  const out = {
    ...seen,
    status: answer?.status() ?? 0,
    landed: new URL(page.url()).pathname,
    kb: kb(() => true),
    script: kb((f) => f.type === "Script" || /\.js$/.test(f.url)),
    styles: kb((f) => f.type === "Stylesheet"),
    pictures: kb((f) => f.type === "Image" || /\.(webp|avif|png|jpe?g|svg)$/.test(f.url)),
    fonts: kb((f) => f.type === "Font"),
    files: list.map((f) => [
      f.url,
      Math.round((f.at - start) * 1000),
      Math.round(((f.end ?? f.at) - start) * 1000),
      Math.round((f.bytes ?? 0) / 1024),
    ]),
  };
  await page.close();
  return out;
}

async function inContext(browser, base, screen, run) {
  const context = await browser.newContext({
    viewport: SIZE,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    // the server draws a phone its own page only when the browser says it is one
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
    timezoneId: "America/Los_Angeles",
    colorScheme: has("light") ? "light" : "dark",
    serviceWorkers: "block",
    extraHTTPHeaders: { "cf-ipcountry": "US" },
    ignoreHTTPSErrors: false,
  });
  try {
    const mine = screen.as ? [["kp-dev-as", screen.as]] : [];
    const pairs = [["__clerk_db_jwt", "none"], ["__client_uat", "0"], ...mine];
    await context.addCookies(pairs.map(([name, value]) => ({ name, value, url: base })));
    return await run(context);
  } finally {
    await context.close();
  }
}

/** The front's own certificate, trusted by name, so the browser keeps files for the second visit. */
const CERT = join(tmpdir(), "karman-front", "cert.pem");
const trust = () => {
  if (!existsSync(CERT)) return [];
  const key = new X509Certificate(readFileSync(CERT)).publicKey.export({
    type: "spki",
    format: "der",
  });
  const hash = createHash("sha256").update(key).digest("base64");
  return [`--ignore-certificate-errors-spki-list=${hash}`];
};
const CLOUD = "/opt/pw-browsers/chromium";
const launch = () =>
  chromium.launch({
    ...(existsSync(CLOUD) ? { executablePath: CLOUD } : { channel: "chrome" }),
    args: [
      "--disable-gpu",
      ...trust(),
      // nothing outside this computer is asked for
      "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
      "--no-proxy-server",
    ],
  });

const NUMBERS = ["frame", "words", "main", "whole", "works", "blocked", "jump", "emptied"];
const WEIGHTS = ["kb", "script", "styles", "pictures", "fonts"];
const LIMITS = { main: 2500, blocked: 200, jump: 0.1, emptied: 0 };
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const rows = [];
const nameOf = (s) => `${s.area}-${s.name}`.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

/** One visit's pictures in a row, each with its second under it. */
async function strip(browser, { frames, started }, file) {
  const at = (s) => frames.filter(([t]) => t <= started + s).at(-1)?.[1];
  const cells = SECONDS.map((s) => {
    const shot = at(s);
    const inside = shot ? `<img src="data:image/jpeg;base64,${shot}">` : `<i></i>`;
    return `<figure>${inside}<figcaption>${s} s</figcaption></figure>`;
  }).join("");
  const page = await browser.newPage({ viewport: { width: 1830, height: 400 } });
  await page.setContent(
    `<style>body{margin:0;background:#111;color:#eee;font:600 15px Arial;display:flex;gap:8px;padding:8px;width:max-content}
     figure{margin:0;width:195px}img,i{width:195px;height:332px;display:block;border-radius:8px;background:#fff}
     figcaption{text-align:center;padding-top:6px}</style>${cells}`
  );
  await page.screenshot({ path: file, type: "jpeg", quality: 82, fullPage: true });
  await page.close();
}

const jobs = [...screens];
async function lane() {
  const browser = await launch();
  for (let screen; (screen = jobs.shift()); ) {
    const runs = Object.fromEntries(SIDES.map(({ side }) => [side, []]));
    for (let i = 0; i < RUNS; i++)
      for (const { side, base } of i % 2 ? [...SIDES].reverse() : SIDES) {
        const seen = await inContext(browser, base, screen, async (context) => ({
          cold: await open(context, base + screen.path),
          warm: await open(context, base + screen.path),
        })).catch((e) => console.error(`${screen.area} ${screen.name} ${side}: ${e.message}`));
        if (seen) runs[side].push(seen);
      }
    for (const { side, base } of SIDES) {
      if (!runs[side].length) continue;
      const row = { ...screen, side };
      for (const visit of ["cold", "warm"]) {
        const list = runs[side].map((r) => r[visit]);
        row[visit] = { ...[...list].sort((a, b) => a.whole - b.whole)[list.length >> 1] };
        for (const n of [...NUMBERS, ...WEIGHTS]) {
          const all = list.map((r) => r[n]);
          const v = n === "emptied" ? Math.max(...all) : median(all);
          row[visit][n] = n === "jump" ? +v.toFixed(3) : Math.round(v);
        }
      }
      rows.push(row);
      const say = (v, keys) => keys.map((n) => `${n} ${v[n]}`).join(" | ");
      console.log(
        `${screen.area}: ${screen.name} [${side}] ${row.cold.status} ${say(row.cold, [...NUMBERS, ...WEIGHTS])} || again ${say(row.warm, [...NUMBERS, "kb"])}`
      );
      if (has("film")) {
        const film = await inContext(browser, base, screen, (c) =>
          open(c, base + screen.path, true)
        );
        await strip(browser, film, join(OUT, `${nameOf(screen)}-${side}.jpg`));
      }
      writeFileSync(join(OUT, "phone-load.json"), JSON.stringify(rows, null, 1));
    }
  }
  await browser.close();
}
await Promise.all(Array.from({ length: Number(arg("lanes", "2")) }, lane));

if (has("check")) {
  // a screen named in the file may be over a general limit for the reason written beside it, never over its own
  const own = JSON.parse(readFileSync(new URL("./phone-limits.json", import.meta.url), "utf8"));
  const over = rows.flatMap((row) =>
    Object.entries({ ...LIMITS, ...own.every, ...own[`${row.area}: ${row.name}`] })
      .filter(([n, most]) => typeof most === "number" && row.cold[n] > most)
      .map(
        ([n, most]) => `${row.area}: ${row.name} [${row.side}] ${n} ${row.cold[n]}, limit ${most}`
      )
  );
  for (const line of over) console.error(`  ${line}`);
  console.log(
    over.length ? `phone-load: ${over.length} over` : "phone-load: every screen in its limits"
  );
  process.exitCode = over.length ? 1 : 0;
}
