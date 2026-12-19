// How the filmed descent behind the home page really moves and loads, recorded for review (founder,
// 2026-12-09: "very fluid and not dissolve from one to another... actually appear like a video"). Run by
// .github/workflows/film-evidence.yml when the film changes, never in the everyday suite (FILM_EVIDENCE).
// Nothing here asserts a pass or a fail: it records, and prints, what a visitor gets.
//
// (a) A video of the home page scrolled top to bottom at a steady 500 px/s, starting 2 s after load:
//     440 x 956 touch (dark, light) and 1440 x 900 (dark), each on a fast connection and throttled to
//     about LTE with two bars (4 Mbps down, 100 ms: through CDP in Chromium; in WebKit, which has no CDP,
//     by holding each film frame back as a 4 Mbps line would). WebKit records the phone, dark.
// (b) From the page itself, without changing the product: fetch, createImageBitmap and drawImage are
//     wrapped (addInitScript) so each frame file's arrival time and each frame drawn are logged. Printed:
//     when 25 / 50 / 100 % of the frames are in; what is on screen 2, 5 and 10 s after load; at each 5 % of
//     scroll, the frame drawn against the frame the scroll asks for; distinct frames seen per 1000 px; how
//     far the film jumps from one drawn frame to the next (1 is a video).
// (c) Presence: each home section centred at 440 x 956, dark and light: a picture, the share of the
//     screen where the film shows (the screen photographed with and without the film), and the layers
//     between the film and the eye at that point.
//
// Everything is written to film-evidence/ and uploaded as the `film-evidence` artifact.
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import sharp from "sharp";
import manifest from "../../public/footage/manifest.json";
import * as frames from "../../src/lib/footage/frames";

const OUT = "film-evidence";
const COUNTS = { dark: manifest.dark, light: manifest.light } as const;
// the share of the page the film runs over (Footage.tsx; 0.82 before the 2026-12-09 re-cut, now the whole page)
const LANDS_AT = Number(process.env.FILM_LANDS_AT ?? 1);
const SPEED = 500; // px per second, a steady human scroll
type Look = "dark" | "light";
type Net = "fast" | "lte";

const RUNS: { name: string; look: Look; w: number; h: number; touch: boolean }[] = [
  { name: "phone-dark", look: "dark", w: 440, h: 956, touch: true },
  { name: "phone-light", look: "light", w: 440, h: 956, touch: true },
  { name: "desktop-dark", look: "dark", w: 1440, h: 900, touch: false },
];

const INSTRUMENT = (look: Look) => {
  try {
    sessionStorage.setItem("karman:claim-seen", "1");
    localStorage.setItem("karman-site-theme", look);
  } catch {
    // storage blocked: the colour scheme below still sets the look
  }
  type Log = {
    requested: Record<string, number>;
    arrived: Record<string, number>;
    draws: [number, number, number, number, number, string][];
  };
  const film: Log = { requested: {}, arrived: {}, draws: [] };
  (window as unknown as { __film: Log }).__film = film;
  const tag = new WeakMap<object, [string, number]>();
  const seen = (u: string) =>
    u.match(/\/footage\/(?:[\w-]+\/)?((?:dark|light)-(?:desktop|phone))\/(\d+)\.webp/);
  const fetch0 = window.fetch;
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const u = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const m = seen(u);
    if (!m) return fetch0(input, init);
    const key = `${m[1]}:${Number(m[2]) - 1}`;
    film.requested[key] ??= performance.now();
    const r = await fetch0(input, init);
    const blob = r.blob.bind(r);
    r.blob = async () => {
      const b = await blob();
      tag.set(b, [m[1], Number(m[2]) - 1]);
      film.arrived[key] ??= performance.now();
      return b;
    };
    return r;
  };
  const cib0 = window.createImageBitmap;
  const tagged = async (src: ImageBitmapSource, ...rest: unknown[]) => {
    const bitmap = await (cib0 as (...a: unknown[]) => Promise<ImageBitmap>)(src, ...rest);
    const t = tag.get(src as object);
    if (t) tag.set(bitmap, t);
    return bitmap;
  };
  window.createImageBitmap = tagged as typeof createImageBitmap;
  const draw0 = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (
    this: CanvasRenderingContext2D,
    img: CanvasImageSource,
    ...rest: number[]
  ) {
    const t = tag.get(img as object);
    if (t) {
      const room = document.documentElement.scrollHeight - innerHeight;
      film.draws.push([performance.now(), t[1], +this.globalAlpha.toFixed(3), scrollY, room, t[0]]);
    }
    return (draw0 as (...a: unknown[]) => void).call(this, img, ...rest);
  } as typeof CanvasRenderingContext2D.prototype.drawImage;
};

const webkit = () => test.info().project.name.includes("webkit");
// WebKit has no CDP: an LTE line is played by holding every response back as one shared 4 Mbps pipe with
// 100 ms of latency would
const RATE = 4_000_000 / 8;
let pipeFree = 0;

async function open(
  browser: Browser,
  run: (typeof RUNS)[number],
  video: boolean,
  slowLine = false
) {
  const baseURL = test.info().project.use.baseURL;
  const context = await browser.newContext({
    baseURL,
    viewport: { width: run.w, height: run.h },
    // FILM_DPR: a diagnosis run at another pixel density (film-evidence.yml, prod job)
    deviceScaleFactor: run.touch ? Number(process.env.FILM_DPR || 3) : 1,
    isMobile: run.touch,
    hasTouch: run.touch,
    colorScheme: run.look,
    reducedMotion: "no-preference",
    ...(video ? { recordVideo: { dir: `${OUT}/raw`, size: { width: run.w, height: run.h } } } : {}),
  });
  await context.addInitScript(INSTRUMENT, run.look);
  // FILM_NO_GLASS: a diagnosis run with the page's frosted glass and blurs switched off, to tell their
  // painting cost from the film's (film-evidence.yml, prod job; never in a recording shown as the site)
  if (process.env.FILM_NO_GLASS)
    await context.addInitScript(() => {
      const s = document.createElement("style");
      s.textContent =
        "*:not(canvas),*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important}";
      document.addEventListener("DOMContentLoaded", () => document.head.append(s));
    });
  // the cookie note already answered ("Essentials only"), as a returning visitor: on a throttled dev server
  // the note can take longer than a test to hydrate and close, and it is not what this records
  await context.addCookies([
    { name: "karman_replay_consent", value: "no", url: baseURL ?? "http://localhost:3000" },
  ]);
  // reads only, against whatever database the suite uses; the cookie note's answer only sets a cookie
  await context.route("**/*", async (r) => {
    // a host that cannot exist (the production-build job's dummy Clerk host): fail at once, never hang
    if (new URL(r.request().url()).hostname.endsWith(".invalid")) return r.abort();
    const reads =
      ["GET", "HEAD"].includes(r.request().method()) ||
      new URL(r.request().url()).pathname === "/api/consent";
    if (!reads) return r.abort();
    if (!slowLine) return r.continue();
    const res = await r.fetch().catch(() => null);
    if (!res) return r.abort();
    const body = await res.body();
    const now = Date.now();
    const start = Math.max(now + 100, pipeFree);
    pipeFree = start + (body.length / RATE) * 1000;
    await new Promise((done) => setTimeout(done, pipeFree - now));
    await r.fulfill({ response: res, body }).catch(() => {});
  });
  return context;
}

async function throttle(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 100,
    downloadThroughput: (4_000_000 / 8) | 0,
    uploadThroughput: (1_000_000 / 8) | 0,
  });
}

async function answerCookieNote(page: Page) {
  const note = page.getByRole("dialog").filter({ hasText: "Cookie Monster" });
  // answered already by the cookie set in open(); if it shows anyway, answer it, but never fail a recording
  // on it
  if (await note.isVisible().catch(() => false)) {
    await note
      .getByRole("button", { name: "Essentials only" })
      .click({ timeout: 10_000 })
      .catch(() => {});
    await expect(note)
      .toHaveCount(0, { timeout: 15_000 })
      .catch(() => {});
  }
}

type Film = {
  requested: Record<string, number>;
  arrived: Record<string, number>;
  draws: [number, number, number, number, number, string][];
};

function summarise(film: Film, look: Look, size: string, load: number, scrollStart: number) {
  const key = `${look}-${size}`;
  const count = COUNTS[look];
  const arrivals = Object.entries(film.arrived)
    .filter(([k]) => k.startsWith(`${key}:`))
    .map(([, t]) => t)
    .sort((a, b) => a - b);
  const firstAsk = Math.min(
    ...Object.entries(film.requested)
      .filter(([k]) => k.startsWith(`${key}:`))
      .map(([, t]) => t)
  );
  const at = (share: number) => {
    const n = Math.ceil(count * share);
    return arrivals.length >= n ? +(arrivals[n - 1] / 1000).toFixed(2) : null;
  };
  // what was on screen: each full-strength draw, with the frame faded in over it (if any)
  const shown: { t: number; base: number; over: number | null; y: number; room: number }[] = [];
  for (const [t, i, a, y, room, k] of film.draws) {
    if (k !== key) continue;
    if (a >= 0.999) shown.push({ t, base: i, over: null, y, room });
    else if (shown.length) shown[shown.length - 1].over = i;
  }
  // the frame the player aims for at scroll y: on this branch through the home page's pace (homeFilmAt);
  // main's player (the before run) has none, and runs the film evenly to LANDS_AT
  const pace = (frames as { homeFilmAt?: (mode: Look, page: number) => number }).homeFilmAt;
  const wanted = (y: number, room: number) => {
    const page = Math.min(1, Math.max(0, room > 0 ? y / (room * LANDS_AT) : 0));
    return Math.round((pace ? pace(look, page) : page) * (count - 1));
  };
  const during = shown.filter((s) => s.t >= scrollStart);
  const steps = [];
  for (let p = 5; p <= 100; p += 5) {
    const s = during.find((d) => d.room > 0 && d.y / d.room >= p / 100 - 1e-6);
    if (!s) {
      steps.push({ scroll: `${p}%`, drawn: null });
      continue;
    }
    const want = wanted(s.y, s.room);
    steps.push({
      scroll: `${p}%`,
      sec: +((s.t - scrollStart) / 1000).toFixed(2),
      drawn: s.base,
      fadingTo: s.over,
      wanted: want,
      standIn: Math.abs(s.base - want) > 2,
    });
  }
  const scrolled = during.length ? Math.max(...during.map((d) => d.y)) : 0;
  const filmPart = during.filter((d) => d.room > 0 && d.y <= d.room * LANDS_AT);
  const filmPx = filmPart.length ? Math.max(...filmPart.map((d) => d.y)) : 0;
  const distinct = new Set(filmPart.map((d) => d.base)).size;
  const ideal = new Set(filmPart.map((d) => wanted(d.y, d.room))).size;
  const standIns = filmPart.filter((d) => Math.abs(d.base - wanted(d.y, d.room)) > 2).length;
  // how far the film moves from one drawn picture to the next (1: the next frame, as a video plays)
  const jumps: number[] = [];
  for (let k = 1; k < filmPart.length; k++) {
    const j = Math.abs(filmPart[k].base - filmPart[k - 1].base);
    if (j > 0) jumps.push(j);
  }
  const sorted = [...jumps].sort((a, b) => a - b);
  const q = (x: number) => (sorted.length ? sorted[Math.floor((sorted.length - 1) * x)] : null);
  // what a visitor sees 2, 5 and 10 s after the page has loaded (scrolling from 2 s)
  const timeline = [2, 5, 10].map((sec) => {
    const t = load + sec * 1000;
    const last = shown.filter((d) => d.t <= t).at(-1);
    return {
      sec,
      framesIn: arrivals.filter((a) => a <= t).length,
      drawn: last?.base ?? "poster",
      wanted: last ? wanted(last.y, last.room) : null,
    };
  });
  return {
    film: key,
    frames: count,
    loadEventSec: +(load / 1000).toFixed(2),
    firstFrameAskedSec: Number.isFinite(firstAsk) ? +(firstAsk / 1000).toFixed(2) : null,
    framesInSec: { "25%": at(0.25), "50%": at(0.5), "100%": at(1) },
    framesInByScrollStart: arrivals.filter((t) => t <= scrollStart).length,
    framesInByEnd: arrivals.length,
    pageScrolledPx: Math.round(scrolled),
    filmScrollPx: Math.round(filmPx),
    pxPerFilmFrame: filmPx ? +(filmPx / (count - 1)).toFixed(1) : null,
    distinctFramesSeen: distinct,
    distinctFramesWanted: ideal,
    distinctSeenPer1000px: filmPx ? +((distinct / filmPx) * 1000).toFixed(1) : null,
    distinctWantedPer1000px: filmPx ? +((ideal / filmPx) * 1000).toFixed(1) : null,
    drawsDuringFilm: filmPart.length,
    standInDrawShare: filmPart.length ? +(standIns / filmPart.length).toFixed(3) : null,
    crossFadedDrawShare: filmPart.length
      ? +(filmPart.filter((d) => d.over !== null).length / filmPart.length).toFixed(3)
      : null,
    frameJumps: {
      count: jumps.length,
      nextFrameShare: jumps.length
        ? +(jumps.filter((j) => j === 1).length / jumps.length).toFixed(3)
        : null,
      median: q(0.5),
      p90: q(0.9),
      max: sorted.at(-1) ?? null,
    },
    timeline,
    steps,
  };
}

test.describe.configure({ mode: "serial", retries: 0 });
test.skip(!process.env.FILM_EVIDENCE, "recorded only by the film evidence workflow");
const numbers: Record<string, unknown> = {};
const numbersFile = () => `${OUT}/numbers-${test.info().project.name}.json`;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  mkdirSync(`${OUT}/videos`, { recursive: true });
  mkdirSync(`${OUT}/sections`, { recursive: true });
  // next dev builds the home page on its first visit: build it before anything is timed or filmed
  const context = await open(browser, RUNS[2], false);
  const page = await context.newPage();
  await page.goto("/", { timeout: 200_000 });
  await page.waitForLoadState("networkidle", { timeout: 200_000 });
  await context.close();
});

for (const net of ["fast", "lte"] as Net[])
  for (const run of RUNS)
    test(`scroll video: ${run.name}, ${net}`, async ({ browser }) => {
      // WebKit records the phone in dark mode, the founder's own phone
      test.skip(webkit() && run.name !== "phone-dark", "WebKit: the phone in dark mode only");
      test.setTimeout(300_000);
      pipeFree = 0;
      const context = await open(browser, run, true, net === "lte" && webkit());
      const page = await context.newPage();
      if (net === "lte" && !webkit()) await throttle(context, page);
      await page.goto("/", { waitUntil: "load", timeout: 200_000 });
      await answerCookieNote(page);
      const load = await page.evaluate(
        () =>
          (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming)
            .loadEventEnd
      );
      // scrolling starts 2 s after load, at a steady pace, to the very bottom. The pace is kept from outside
      // the page, by the clock, so a page that stalls is filmed stalling (a pace kept by the page's own
      // requestAnimationFrame jumped the whole page in one second after a stall, 2026-12-09 before-run).
      const now0 = await page.evaluate(() => performance.now());
      await page.waitForTimeout(Math.max(0, load + 2000 - now0));
      const scrollStart = await page.evaluate(() => performance.now());
      const t0 = Date.now();
      for (;;) {
        const y = ((Date.now() - t0) / 1000) * SPEED;
        const end = await page.evaluate((to) => {
          window.scrollTo(0, to);
          return scrollY >= document.documentElement.scrollHeight - innerHeight - 2;
        }, y);
        if (end || Date.now() - t0 > 90_000) break;
        await page.waitForTimeout(30);
      }
      await page.waitForTimeout(2500);
      const film = await page.evaluate(() => (window as unknown as { __film: Film }).__film);
      // when the poster picture (the film's first frame, a CSS background) had arrived, from navigation start
      const posterSec = await page.evaluate(() => {
        const bg = getComputedStyle(
          document.querySelector("[data-backdrop] [class*=poster]") ?? document.body
        ).backgroundImage;
        const src = /url\("?([^")]+)"?\)/.exec(bg)?.[1];
        if (!src) return null;
        const hit = performance
          .getEntriesByType("resource")
          .find((e) => e.name === new URL(src, location.href).href) as
          | PerformanceResourceTiming
          | undefined;
        return hit ? +(hit.responseEnd / 1000).toFixed(2) : null;
      });
      const size = run.w <= 700 ? "phone" : "desktop";
      const summary = summarise(film, run.look, size, load, scrollStart);
      const engine = webkit() ? "webkit" : "chromium";
      // the first paint (the inlined first picture shows from it on the home page)
      const firstPaintSec = await page.evaluate(() => {
        const p = performance.getEntriesByName("first-contentful-paint")[0];
        return p ? +(p.startTime / 1000).toFixed(2) : null;
      });
      numbers[`${engine}-${run.name}-${net}`] = { ...summary, posterSec, firstPaintSec };
      console.log(`FILM ${engine} ${run.name} ${net} ${JSON.stringify(summary)}`);
      writeFileSync(`${OUT}/draws-${engine}-${run.name}-${net}.json`, JSON.stringify(film));
      const video = page.video();
      await context.close();
      await video?.saveAs(`${OUT}/videos/home-${engine}-${run.name}-${net}.webm`);
      writeFileSync(numbersFile(), JSON.stringify(numbers, null, 2));
      // a run that never got the film (an error page, a blocked request) records nothing worth watching
      expect(summary.framesInByEnd, "frames downloaded").toBeGreaterThan(0);
      expect(summary.drawsDuringFilm, "frames drawn while scrolling").toBeGreaterThan(0);
    });

const SECTIONS = ["claim", "proof", "offer", "who", "how", "receipts", "ask", "footer"];

for (const look of ["dark", "light"] as Look[])
  test(`presence of the film behind each home section, phone, ${look}`, async ({ browser }) => {
    test.skip(webkit(), "Chromium only");
    test.setTimeout(240_000);
    const run = { name: `phone-${look}`, look, w: 440, h: 956, touch: true };
    const context = await open(browser, run, false);
    const page = await context.newPage();
    await page.goto("/", { waitUntil: "load" });
    await answerCookieNote(page);
    await page.waitForLoadState("networkidle");
    const out: Record<string, unknown> = {};
    for (const id of SECTIONS) {
      const el = id === "footer" ? page.locator("footer.ft") : page.locator(`section#${id}`);
      if ((await el.count()) === 0) continue;
      await el.first().evaluate((n) => n.scrollIntoView({ block: "center" }));
      // the camera glides to where the scroll asks, and the frames near it arrive
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/sections/home-${look}-${id}.png` });
      const withFilm = await page.screenshot();
      // the same screen with the film taken away (the stage's own plain colour shows instead)
      const off = await page.addStyleTag({
        content:
          "[data-backdrop] canvas, [data-backdrop] [class*=poster] { visibility: hidden !important; }",
      });
      await page.waitForTimeout(200);
      const without = await page.screenshot();
      await off.evaluate((n) => (n as HTMLElement).remove());
      const a = await sharp(withFilm).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const b = await sharp(without).removeAlpha().raw().toBuffer();
      let shows = 0;
      let total = 0;
      let change = 0;
      for (let i = 0; i < a.data.length; i += 3 * 4) {
        const d = Math.max(
          Math.abs(a.data[i] - b[i]),
          Math.abs(a.data[i + 1] - b[i + 1]),
          Math.abs(a.data[i + 2] - b[i + 2])
        );
        total++;
        change += d;
        if (d > 12) shows++;
      }
      // what lies between the film and the eye, at a grid of points over the screen
      const layers = await page.evaluate(() => {
        const stage = document.querySelector("[data-backdrop]");
        const seen = new Map<string, number>();
        let opaque = 0;
        let n = 0;
        for (let gx = 0; gx < 9; gx++)
          for (let gy = 0; gy < 17; gy++) {
            const x = ((gx + 0.5) * innerWidth) / 9;
            const y = ((gy + 0.5) * innerHeight) / 17;
            n++;
            let solid = false;
            for (const node of document.elementsFromPoint(x, y)) {
              if (!stage || node === stage || stage.contains(node)) break;
              const cs = getComputedStyle(node);
              if (cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
              const bg = cs.backgroundColor;
              const img = cs.backgroundImage;
              const alpha = (bg.match(/[\d.]+/g) ?? []).map(Number);
              const a = alpha.length === 4 ? alpha[3] : alpha.length === 3 ? 1 : 0;
              if (a === 0 && img === "none" && cs.backdropFilter === "none") continue;
              if (a >= 0.95) solid = true;
              const name = `${node.tagName.toLowerCase()}.${
                typeof node.className === "string"
                  ? node.className.split(" ").slice(0, 2).join(".")
                  : ""
              } bg=${bg}${img !== "none" ? ` img=${img.slice(0, 90)}` : ""}${
                cs.backdropFilter !== "none" ? ` blur=${cs.backdropFilter}` : ""
              } opacity=${cs.opacity}`;
              seen.set(name, (seen.get(name) ?? 0) + 1);
            }
            if (solid) opaque++;
          }
        const veil = stage ? getComputedStyle(stage, "::after").backgroundImage : null;
        return {
          solidCoverShare: +(opaque / n).toFixed(2),
          veil,
          layers: [...seen.entries()].sort((p, q) => q[1] - p[1]).slice(0, 6),
        };
      });
      out[id] = {
        filmShowsShare: +(shows / total).toFixed(2),
        meanChangeWhenFilmRemoved: +(change / total).toFixed(1),
        ...layers,
      };
    }
    numbers[`presence-phone-${look}`] = out;
    console.log(`FILM presence phone ${look} ${JSON.stringify(out)}`);
    writeFileSync(numbersFile(), JSON.stringify(numbers, null, 2));
    await context.close();
  });
