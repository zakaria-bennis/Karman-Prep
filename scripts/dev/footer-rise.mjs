// The word that rises out of the footer's lake (src/lib/valley/lake), filmed and timed.
//
//   node scripts/dev/footer-rise.mjs film  --out films/ [--base http://localhost:3000] [--url /]
//        [--only fast-laptop] [--scheme dark]
//     Films a fast, a slow and a stop-and-go scroll, on a laptop and a phone. The page runs on a clock that moves
//     only from picture to picture, so a computer with no graphics card films the motion as it is, but not how
//     smoothly a real one draws it. Needs ffmpeg.
//
//   node scripts/dev/footer-rise.mjs times [--base …] [--url /] [--browser chrome|webkit] [--phone]
//     On a computer with a graphics card: opens a window, scrolls down to the footer in real time and says how long
//     each picture took while the word came up, how often the canvas changed its size meanwhile, and how often the page
//     waited for the graphics card. Then the visitor stays, and it says how long the longest pause was in the six seconds
//     after that (the research museum is made ready then). Leave the window in front until it closes. --base https://karmanprep.com times the
//     site as it is now. --quick makes sure the script itself works, on a computer without a graphics card.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium, webkit } from "playwright";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3000");
const url = arg("url", "/");
const scheme = arg("scheme", "dark");

const SIZES = {
  laptop: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true },
};
const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const line = (t) => Math.min(1, Math.max(0, t));
/** How many screens are left below, t seconds into the film. */
const SCROLLS = {
  fast: { from: 6, seconds: 4, left: (t) => 6 * (1 - ease(t / 0.7)) },
  slow: { from: 1.3, seconds: 7, left: (t) => 1.3 * (1 - line(t / 4.5)) },
  "stop-and-go": {
    from: 1.3,
    seconds: 9.5,
    left: (t) => {
      const go = [
        [0, 1.3],
        [0.5, 0.42],
        [1.2, 0.42],
        [1.4, 0.3],
        [2.2, 0.3],
        [2.4, 0.12],
        [3, 0.12],
        [3.3, 0.6],
        [3.5, 0.6],
        [3.9, 0],
        [6, 0],
        [6.3, 1.5],
        [6.7, 1.5],
        [7.1, 0],
        [99, 0],
      ];
      const i = go.findIndex(([at]) => at > t);
      const [[a, x], [b, y]] = [go[i - 1], go[i]];
      return x + ((y - x) * (t - a)) / (b - a);
    },
  },
};

/** Without a graphics card: slow, but the same picture. PW_CHROME: a Chrome to use in place of Playwright's own. */
const SOFT = {
  executablePath: process.env.PW_CHROME || undefined,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
};

/** In the page: what a visitor would have to press or wait for is out of the way, and dark mode is on. */
function prepare({ scheme, soft }) {
  sessionStorage.setItem("karman:intro-seen", "1");
  if (soft) sessionStorage.setItem("karman:valley-soft", "1");
  localStorage.setItem("karman-site-theme", scheme);
  addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style");
    style.textContent =
      'nextjs-portal,.cookie,[data-cookie],[role="dialog"]{display:none!important}html{scroll-behavior:auto!important}';
    document.head.append(style);
  });
}

/** In the page: a clock that stands still once it is held, and moves by __step. */
function heldClock() {
  const real = {
    raf: window.requestAnimationFrame.bind(window),
    caf: window.cancelAnimationFrame.bind(window),
    now: performance.now.bind(performance),
  };
  let held = null;
  let queue = new Map();
  let id = 1e6;
  window.requestAnimationFrame = (f) => {
    if (held === null) return real.raf(f);
    queue.set(++id, f);
    return id;
  };
  window.cancelAnimationFrame = (n) => (queue.delete(n), real.caf(n));
  performance.now = () => held ?? real.now();
  window.__hold = () => (held = real.now());
  window.__clock = () => held;
  window.__step = (ms, left) => {
    held += ms;
    for (const a of document.getAnimations()) {
      if (a.timeline !== document.timeline || a.effect?.target?.closest("[data-away]")) continue;
      a.pause();
      a.currentTime = Number(a.currentTime ?? 0) + ms;
    }
    if (left !== undefined) {
      const h = innerHeight;
      const to = Math.round(document.documentElement.scrollHeight - h - left * h);
      /* a page that stands still says nothing: the lake is made ready only then */
      if (Math.abs(to - scrollY) >= 1) {
        scrollTo(0, to);
        dispatchEvent(new Event("scroll"));
      }
    }
    const now = queue;
    queue = new Map();
    now.forEach((f) => f(held));
  };
}

async function film(browser, name, size, out) {
  const { from, seconds, left } = SCROLLS[name];
  const page = await (await browser.newContext({ ...SIZES[size], colorScheme: scheme })).newPage();
  await page.addInitScript(prepare, { scheme, soft: true });
  await page.addInitScript(heldClock);
  /* the lake's own file takes as long to come, by the film's clock, as it does on an ordinary connection */
  let clock = 0;
  await page.route(/lake[^/]*\.js/i, async (route) => {
    const asked = clock;
    while (asked && clock < asked + 0.5) await new Promise((go) => setTimeout(go, 20));
    await route.continue();
  });
  await page.goto(base + url, { waitUntil: "load", timeout: 90_000 });
  await page.waitForSelector('#ks[data-valley="ready"]', { timeout: 90_000 });
  await page.evaluate((x) => {
    scrollTo(0, document.documentElement.scrollHeight - innerHeight * (1 + x));
    window.__hold();
    /* fewer dots: the motion is the same, and a picture takes one second, not three */
    window.__flight(null, 0, 0, 90_000);
  }, from);
  /* a visitor who has read for ten seconds */
  for (let i = 0; i < 20; i++) {
    clock += 0.5;
    await page.evaluate(() => window.__step(500));
    await page.waitForTimeout(150);
  }
  /* by then a graphics card has the lake ready; without one it takes longer than the film's clock says */
  for (let i = 0; i < 600; i++) {
    if (await page.evaluate(() => document.getElementById("ks").dataset.lake === "up")) break;
    await page.evaluate(() => window.__step(0));
    await page.waitForTimeout(200);
  }
  const frames = join(out, `.${name}-${size}`);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  const fps = 24;
  for (let i = 0; i < seconds * fps; i++) {
    clock += 1 / fps;
    await page.evaluate(([ms, x]) => window.__step(ms, x), [1000 / fps, left(i / fps)]);
    await page.screenshot({
      path: join(frames, `${String(i).padStart(4, "0")}.jpg`),
      type: "jpeg",
      quality: 88,
    });
  }
  await page.context().close();
  const to = join(out, `${name}-${size}.mp4`);
  const args = [
    "-y",
    "-loglevel",
    "error",
    "-framerate",
    String(fps),
    "-i",
    join(frames, "%04d.jpg"),
  ];
  execFileSync("ffmpeg", [
    ...args,
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "24",
    "-vf",
    "scale=trunc(iw/2)*2:-2",
    to,
  ]);
  if (!process.argv.includes("--keep")) rmSync(frames, { recursive: true });
  console.log(to);
}

/** In the page: counts what can hold a picture up. */
function watch() {
  window.__held = { sizes: [], waits: [], drawn: [] };
  for (const kind of [HTMLCanvasElement]) {
    const own = Object.getOwnPropertyDescriptor(kind.prototype, "width");
    Object.defineProperty(kind.prototype, "width", {
      ...own,
      set(v) {
        if (this.closest?.("[data-backdrop]")) window.__held.sizes.push(performance.now());
        own.set.call(this, v);
      },
    });
  }
  const gl = WebGL2RenderingContext.prototype;
  const draw = gl.drawElements;
  gl.drawElements = function (...a) {
    const { drawn } = window.__held;
    const now = document.timeline.currentTime;
    if (this.canvas.closest?.("[data-backdrop]") && drawn.at(-1) !== now) drawn.push(now);
    return draw.apply(this, a);
  };
  for (const [name, list] of [
    ["readPixels", "waits"],
    ["renderbufferStorageMultisample", "sizes"],
  ]) {
    const own = gl[name];
    gl[name] = function (...a) {
      window.__held[list].push(performance.now());
      return own.apply(this, a);
    };
  }
}

async function times() {
  const kind = arg("browser", "chrome");
  const phone = process.argv.includes("--phone");
  const quick = process.argv.includes("--quick");
  const browser = await (kind === "webkit"
    ? webkit.launch({ headless: quick })
    : quick
      ? chromium.launch(SOFT)
      : chromium.launch({ headless: false, channel: "chrome" }));
  for (const [name, wait, seconds] of [
    ["fast, straight after the page opens", 300, 0.7],
    ["fast, after ten seconds", 10_000, 0.7],
    ["slow, after ten seconds", 10_000, 5],
  ]) {
    const size = phone ? SIZES.phone : SIZES.laptop;
    const context = await browser.newContext({ ...size, deviceScaleFactor: phone ? 3 : 2 });
    const page = await context.newPage();
    await page.addInitScript(prepare, { scheme, soft: quick });
    await page.addInitScript(watch);
    await page.goto(base + url, { waitUntil: "load" });
    await page.waitForSelector('#ks[data-valley="ready"]', { timeout: 60_000 });
    await page.waitForTimeout(wait);
    const r = await page.evaluate(async (secs) => {
      const max = document.documentElement.scrollHeight - innerHeight;
      const from = Math.max(0, max - innerHeight * (secs < 1 ? 6 : 1.3));
      scrollTo(0, from);
      await new Promise((go) => setTimeout(go, 400));
      const t0 = performance.now();
      const gaps = [];
      const later = [];
      const rise = (secs + 4.5) * 1000;
      const logo = document.querySelector(".ft-lake .k-logo");
      let flat = 0;
      let last = t0;
      await new Promise((done) => {
        const step = (now) => {
          (now - t0 < rise ? gaps : later).push(now - last);
          last = now;
          const t = Math.min(1, (now - t0) / 1000 / secs);
          if (t < 1) scrollTo(0, from + (max - from) * (secs < 1 ? 1 - (1 - t) ** 3 : t));
          if (
            Number(getComputedStyle(logo).opacity) > 0.01 &&
            logo.getBoundingClientRect().top < innerHeight
          )
            flat++;
          if (now - t0 < rise + 6000) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });
      const { sizes, waits, drawn } = window.__held;
      gaps.shift();
      const sorted = [...gaps].sort((a, b) => a - b);
      const at = (q) => Math.round(sorted[Math.floor(sorted.length * q)] * 10) / 10;
      return {
        lake: document.getElementById("ks").dataset.lake,
        pictures: gaps.length,
        "the valley drawn, times a second": Math.round(
          (drawn.filter((t) => t > t0 && t < t0 + rise).length * 1000) / rise
        ),
        "half of them within ms": at(0.5),
        "95 in 100 within ms": at(0.95),
        "longest ms": at(0.9999),
        "over 25 ms": gaps.filter((g) => g > 25).length,
        "over 50 ms": gaps.filter((g) => g > 50).length,
        "canvas or picture given a new size": sizes.filter((t) => t > t0 && t < t0 + rise).length,
        "waited for the graphics card": waits.filter((t) => t > t0 && t < t0 + rise).length,
        "pictures with the flat logo in view": flat,
        "longest ms, once it stands": Math.round(Math.max(0, ...later) * 10) / 10,
        "over 50 ms, once it stands": later.filter((g) => g > 50).length,
      };
    }, seconds);
    console.log(`\n${kind}${phone ? ", phone size" : ""}: ${name}`);
    console.table(r);
    await context.close();
    if (quick) break;
  }
  await browser.close();
}

if (process.argv[2] === "times") await times();
else if (process.argv[2] === "film") {
  const out = arg("out", "footer-films");
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch(SOFT);
  const only = arg("only");
  for (const name of Object.keys(SCROLLS))
    for (const size of Object.keys(SIZES))
      if (!only || `${name}-${size}` === only) await film(browser, name, size, out);
  await browser.close();
} else console.log("film or times: see the top of this file");
