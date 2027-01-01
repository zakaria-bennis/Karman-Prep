// The landscape behind the site (src/lib/valley), photographed and filmed on the real pages, the same way each time, so
// a change can be held beside what was there.
//
//   npm run dev:next   (in another terminal), then:
//   node scripts/dev/landscape-review.mjs --out prototypes/<name>/after [--base http://localhost:3000]
//        [--only stills|birds|scroll|still-switch|cabin-birds] [--size laptop|phone] [--scheme dark|light] [--spot home]
//
// Works without a graphics card, slowly: the films run on a clock that moves only from picture to picture, so they show
// the motion as it is, but not how smoothly a real card draws it. Several can run side by side. Needs ffmpeg.
// PW_CHROME: a Chrome to use in place of Playwright's own.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import { heldClock } from "./held-clock.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const base = arg("base", "http://localhost:3000");
const out = arg("out", "landscape-review");
const only = arg("only");
const FPS = 24;
const SIZES = {
  laptop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  },
};
/** As many dots as a real one draws: where a laptop starts, and what a phone at rest has (valley/pace.ts). */
const DOTS = { laptop: 1_300_000, phone: 900_000 };
/** Where the pictures are taken: a page, and how far down it (1: the footer). */
const SPOTS = {
  "1-home": ["/", 0],
  "2-home-further": ["/", 0.4],
  "3-home-lower": ["/", 0.75],
  "4-footer": ["/", 1],
  "5-pricing": ["/pricing", 0],
  "6-sign-in": ["/auth/sign-in", 0],
};
/** The home page's own way from the scroll to a place on the route (valley/engine.ts). */
const LAKE_AT = 0.9;
const WAY_DOWN = 0.95;

const browser = await chromium.launch({
  executablePath: process.env.PW_CHROME || undefined,
  args: [
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    /* a page handed over by open(), below, may still talk to the dev server */
    "--disable-features=LocalNetworkAccessChecks",
  ],
});

/** In the page: nothing to press or wait for is in the way. */
function prepare(scheme) {
  sessionStorage.setItem("karman:intro-seen", "1");
  sessionStorage.setItem("karman:valley-soft", "1");
  sessionStorage.setItem("karman:cabin-seen", "1");
  localStorage.setItem("karman-site-theme", scheme);
  addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style");
    style.textContent =
      'nextjs-portal,.cookie,[data-cookie],[role="dialog"]{display:none!important}html{scroll-behavior:auto!important}' +
      /* drawn without a graphics card, Chromium cuts off as much of the canvas's foot as the top bar covers of its head */
      "[data-backdrop] canvas{transform:rotate(.0001deg)}";
    document.head.append(style);
  });
}

async function open(url, size, scheme, more = {}) {
  const context = await browser.newContext({ ...SIZES[size], colorScheme: scheme, ...more });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.log("page error:", String(e).slice(0, 200)));
  await page.addInitScript(prepare, scheme);
  await page.addInitScript(heldClock);
  /* without real sign-in keys the page would send a browser off to its sign-in service first: ask for it plainly */
  if (url.startsWith("/auth"))
    await page.route(base + url, async (route) =>
      route.fulfill({ response: await route.fetch({ headers: { accept: "*/*" } }) })
    );
  await page.goto(base + url, { waitUntil: "load", timeout: 120_000 });
  await page.waitForSelector('#ks[data-valley="ready"]', { state: "attached", timeout: 400_000 });
  return page;
}
/** The lake, made ready with few dots: without a graphics card it would take minutes. */
async function lakeUp(page) {
  await page.evaluate(() => window.__flight(null, 0, 0, 60_000));
  await page.waitForFunction(() => document.getElementById("ks").dataset.lake === "up", null, {
    timeout: 240_000,
  });
}

async function still(name, size, scheme) {
  const [url, at] = SPOTS[name];
  const page = await open(url, size, scheme);
  if (url.startsWith("/auth"))
    await page.waitForFunction(
      () => document.getElementById("ks").dataset.cabin !== undefined,
      null,
      {
        timeout: 120_000,
      }
    );
  await page.evaluate((to) => {
    const max = document.documentElement.scrollHeight - innerHeight;
    scrollTo(0, max * to);
    /* the picture waits, so the page's own entrances do not share the processor with it */
    if (to < 1 && location.pathname[1] !== "a") window.__flight(0, 0, 0, 10_000);
  }, at);
  if (at === 1) await lakeUp(page);
  await page.waitForTimeout(1800);
  await page.evaluate(
    ([at, night, dots, url, lake, way]) => {
      if (url.startsWith("/auth")) return window.__visit(9, night, dots);
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = url === "/" ? lake * Math.min(1, scrollY / (max - way * innerHeight)) : 0;
      window.__flight(p, night, 40, dots, at === 1 ? 1 : 0);
    },
    [at, scheme === "dark" ? 1 : 0, DOTS[size], url, LAKE_AT, WAY_DOWN]
  );
  const file = join(out, `${name}-${size}-${scheme}.jpg`);
  await sharp(await page.screenshot({ type: "png", timeout: 120_000 }))
    .jpeg({ quality: 86 })
    .toFile(file);
  console.log(file);
  await page.context().close();
}

/** Films `seconds` of a page whose clock is held. `each`: what happens before each picture. */
async function roll(page, name, seconds, each, clip) {
  const frames = join(out, `.${name}`);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  for (let i = 0; i < seconds * FPS; i++) {
    await each(i / FPS, 1000 / FPS);
    await page.screenshot({
      path: join(frames, `${String(i).padStart(4, "0")}.jpg`),
      type: "jpeg",
      quality: 90,
      clip,
      timeout: 120_000,
    });
  }
  await page.context().close();
  const to = join(out, `${name}.mp4`);
  const input = ["-framerate", String(FPS), "-i", join(frames, "%04d.jpg")];
  const how = ["-pix_fmt", "yuv420p", "-crf", "23", "-movflags", "+faststart"];
  const even = ["-vf", "scale=min(1440\\,trunc(iw/2)*2):-2"];
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...input, ...how, ...even, to]);
  rmSync(frames, { recursive: true });
  console.log(to);
}
const step = (page, ms, left) =>
  page.evaluate(([ms, left]) => window.__step(ms, left ?? undefined), [ms, left ?? null]);

const films = {
  /** The birds over the opening, for ten seconds; the land behind them rests. */
  async birds(scheme) {
    const page = await open("/", "laptop", scheme);
    await page.evaluate(
      (night) => {
        window.__flight(0, night, 40, 1_300_000);
        window.__hold();
      },
      scheme === "dark" ? 1 : 0
    );
    for (let i = 0; i < 40; i++) await step(page, 50);
    await roll(page, `birds-${scheme}`, 10, (_, ms) => step(page, ms));
  },
  /** A phone, scrolled down the home page in flicks, as a thumb does it. */
  async scroll(scheme) {
    const page = await open("/", "phone", scheme, { deviceScaleFactor: 2 });
    await lakeUp(page);
    const all = await page.evaluate(() => {
      window.__hold();
      window.__flight(null, 0, 0, 150_000);
      return document.documentElement.scrollHeight / innerHeight - 1;
    });
    const flicks = 6;
    const ease = (t) => 1 - (1 - Math.min(1, t)) ** 3;
    await roll(page, `phone-scroll-${scheme}`, 11, (t, ms) => {
      const at = Math.min(flicks, Math.floor(t / 1.5) + ease((t % 1.5) / 1.25));
      return step(page, ms, all * (1 - at / flicks));
    });
  },
  /** Reduce motion pressed while the lake ripples and Karman's eyes are shut, and let go again 4 seconds later.
   *  `--by device`: the device's own setting changes instead of the footer's button. */
  async "still-switch"(scheme) {
    const page = await open("/", "laptop", scheme, { deviceScaleFactor: 1 });
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await lakeUp(page);
    await page.evaluate(() => {
      window.__hold();
      window.__flight(null, 0, 0, 260_000);
    });
    for (let i = 0; i < 12; i++) await step(page, 200);
    const mouse = (t) =>
      page.mouse.move(720 + 330 * Math.sin(t * 2.1), 640 + 70 * Math.sin(t * 3.3 + 1));
    const device = arg("by") === "device";
    let held = false;
    const press = async () => {
      held = !held;
      if (device) await page.emulateMedia({ reducedMotion: held ? "reduce" : "no-preference" });
      else await page.evaluate(() => document.querySelector(".ft .motion").click());
    };
    /* how dark it is where his eyes are: almost nothing is left of them when they shut */
    const eyes = async () => {
      const clip = { x: 490, y: 596, width: 84, height: 36 };
      const shot = await page.screenshot({ clip, type: "png", timeout: 120_000 });
      const dots = await sharp(shot).greyscale().raw().toBuffer();
      return dots.filter((v) => v < 60).length;
    };
    let most = 0;
    let rest = [0, 0];
    let at = Infinity;
    const name = `reduce-motion${device ? "-device" : ""}-${scheme}`;
    await roll(page, name, 12, async (t, ms) => {
      if (!held && at === Infinity) await mouse(t);
      if (at === Infinity && t > 1) {
        const dark = await eyes();
        most = Math.max(most, dark);
        if (t > 2 && dark < most * 0.5) {
          at = t;
          console.log(`pressed at ${t.toFixed(2)} s, his eyes shut (${dark} of ${most} dark dots)`);
          await press();
        }
      } else if (held && t >= at + 4) await press();
      await step(page, ms);
      if (held) rest = [await eyes(), most];
    });
    console.log(`at rest: ${rest[0]} of ${rest[1]} dark dots`);
  },
  /** The birds over the village, on the way to the sign-in page's cabin. */
  async "cabin-birds"(scheme) {
    const page = await open("/auth/sign-in", "laptop", scheme, { deviceScaleFactor: 1 });
    await page.waitForFunction(() => document.getElementById("ks").dataset.cabin === "up", null, {
      timeout: 120_000,
    });
    await page.evaluate(() => window.__hold());
    const night = scheme === "dark" ? 1 : 0;
    await roll(page, `village-birds-${scheme}`, 8, (t) =>
      page.evaluate(([t, n]) => window.__visit(t, n, 400_000), [t + 10, night])
    );
  },
};

mkdirSync(out, { recursive: true });
const wants = (value, name) => !arg(name) || arg(name) === value;
if (!only || only === "stills")
  for (const size of Object.keys(SIZES))
    for (const scheme of ["dark", "light"])
      for (const name of Object.keys(SPOTS))
        if (
          wants(size, "size") &&
          wants(scheme, "scheme") &&
          (!arg("spot") || name === arg("spot"))
        )
          await still(name, size, scheme);
for (const [name, film] of Object.entries(films))
  if (!only || only === name) await film(arg("scheme", "dark"));
await browser.close();
