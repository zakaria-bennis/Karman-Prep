// The film on the phone at the opening of For tutors (PhoneFilm.tsx): the real tutor portal over a made-up full week
// (/dev/tutor-tour?sample=1&busy=1), going from Today to Students, Schedule, Statuses and back to Today, by day and by
// night. The page's clock is stepped by hand, one picture at a time, so every movement is the portal's own, whole and
// smooth. The film ends on the picture it starts with, so it goes round with no seam. Run it again whenever one of
// the four screens or the phone's bar changes, then watch both films.
//   public/site/tutors/film-phone-<day|night>.mp4, and its first picture, film-phone-<day|night>.webp
// Usage: node scripts/dev/tutor-film.mjs [day|night] [baseUrl]
//        with the dev server running; needs ffmpeg, and Playwright's Chromium or CHROMIUM=<path to one>.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const [when = "", base = "http://localhost:3000"] = process.argv.slice(2);
const OUT = "public/site/tutors/film-phone";
const TABS = ["Today", "Students", "Schedule", "Statuses"];
/** An afternoon with the first session an hour away. */
const NOW = Date.parse("2026-12-22T14:30:00-08:00");
const PAGE = `/dev/tutor-tour?sample=1&busy=1&now=${NOW}`;
const PLACE = "lake";
/** The iPhone frame's own screen shape, and the film's width. */
const VIEW = { width: 360, height: 789 };
const SCALE = 3;
const WIDTH = 720;
/** The strip at the top that the clock and the island have to themselves. */
const INSET = 52;
/** Pictures in one change of tab, and the portal's milliseconds in each: at 30 a second it runs at half speed, so the
 *  eye can follow the selector. */
const STEPS = 43;
const STEP_MS = 1000 / 60;
const FPS = 30;
/** Seconds each tab stands before the next. */
const REST = 2;
/** The sky behind the clock, and the water under the bar, in the place's own colors. */
const EDGE = { day: ["#58a5eb", "#8fc3ea"], night: ["#0f3966", "#0f2a38"] };

const W = VIEW.width * SCALE;
const H = VIEW.height * SCALE;
/** What scrolls under the clock and under the bar melts into the sky and the water, and the bar stays whole over it. */
async function finish(png, look) {
  const [sky, water] = EDGE[look];
  const bar = {
    left: 36,
    top: Math.round(H * 0.874),
    width: W - 72,
    height: Math.round(H * 0.102),
  };
  const fade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <linearGradient id="s" x2="0" y2="1"><stop offset=".62" stop-color="${sky}"/><stop offset="1" stop-color="${sky}" stop-opacity="0"/></linearGradient>
    <linearGradient id="w" x2="0" y2="1"><stop stop-color="${water}" stop-opacity="0"/><stop offset=".62" stop-color="${water}"/></linearGradient>
    <rect width="${W}" height="212" fill="url(#s)"/><rect y="${H * 0.85}" width="${W}" height="${H * 0.15}" fill="url(#w)"/></svg>`);
  const round = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${bar.width}" height="${bar.height}"><rect width="100%" height="100%" rx="106"/></svg>`
  );
  const over = await sharp(png)
    .extract(bar)
    .ensureAlpha()
    .composite([{ input: round, blend: "dest-in" }])
    .png()
    .toBuffer();
  const whole = await sharp(png)
    .composite([{ input: fade }, { input: over, left: bar.left, top: bar.top }])
    .png()
    .toBuffer();
  return sharp(whole).resize(WIDTH);
}

const browser = await chromium.launch({
  args: ["--disable-3d-apis"],
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
});

/** One tab standing, then the change to the next, as a list of pictures. */
async function hop(look, i, dir) {
  const theme = look === "day" ? "light" : "dark";
  const ctx = await browser.newContext({
    viewport: VIEW,
    deviceScaleFactor: SCALE,
    isMobile: true,
    hasTouch: true,
    colorScheme: theme,
    timezoneId: "America/Los_Angeles",
  });
  await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: base }]);
  await ctx.addInitScript((mode) => {
    localStorage.setItem("karman-portal-mode", mode);
    localStorage.setItem("karman-site-theme", mode);
  }, theme);
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(NOW) });
  await (
    await ctx.newCDPSession(page)
  ).send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 16, bottomMax: 16 } });
  // the homework Today suggests is read from here, and a made-up tutor has no answers to read
  await page.route("**/api/tutor/findings*", (route) => {
    const ids = new URL(route.request().url()).searchParams.get("students")?.split(",") ?? [];
    const teach = ["Verb tense", "Percentages"].map((name, n) => ({
      id: `s${n}`,
      name,
      section: "Math",
      level: 2,
      reading: "shaky",
      says: "Knows it, but slips",
      todo: "Check one step together",
      missed: 3,
      of: 9,
    }));
    const students = Object.fromEntries(
      ids.map((id) => [id, { teach, habit: null, answers: 640 }])
    );
    return route.fulfill({ json: { students, classes: {} } });
  });
  await page.goto(`${base}${PAGE}${look === "day" ? "&night=0" : ""}`, {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await page.waitForFunction(
    (n) => document.querySelectorAll("ul[data-form=bar] button[aria-label]").length > n,
    TABS.length - 1
  );
  // a press in the menu writes a new address, and the made-up tutor stays in it: set once the page is up, so it comes
  // before the router's own reading of the address. The portal also reads itself again after a press, which would
  // redraw it in the middle of a movement; it leaves that out while it has no connection (useQuietRefresh.ts)
  await page.evaluate(
    (keep) => {
      Object.defineProperty(navigator, "onLine", { get: () => false });
      const push = history.pushState;
      history.pushState = function (state, unused, to) {
        const url = new URL(to, location.href);
        for (const [k, v] of new URLSearchParams(keep)) url.searchParams.set(k, v);
        return push.call(this, state, unused, url.pathname + url.search);
      };
    },
    `${PAGE.split("?")[1]}${look === "day" ? "&night=0" : ""}`
  );
  await page.addStyleTag({
    content: `nextjs-portal, .kp-conn, [aria-label="Demo switches"] { display: none !important }
      main { padding-top: ${INSET}px !important }
      [data-today] { scroll-margin-top: ${INSET + 10}px !important }`,
  });
  await page.evaluate((place) => {
    for (const still of ["day", "night", "day-phone", "night-phone"])
      document.documentElement.style.setProperty(
        `--still-${still}`,
        `url(/places/${place}/still-${still}.webp)`
      );
  }, PLACE);
  await page.waitForTimeout(4000);

  const press = (tab) =>
    page.evaluate((name) => {
      const all = [...document.querySelectorAll("ul[data-form=bar] button")];
      all.find((b) => b.getAttribute("aria-label") === name).click();
    }, tab);
  const next = TABS[(i + 1) % TABS.length];
  // both have been open once, so nothing arrives late in the film
  for (const tab of [next, TABS[i]]) {
    await press(tab);
    await page.waitForFunction(
      (name) =>
        document.querySelector("ul[data-form=bar] [aria-current]")?.getAttribute("aria-label") ===
        name,
      tab
    );
    await page.waitForTimeout(3000);
  }
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 50)));
  /** Moves the styles' own animations on by as much as the clock. */
  const step = (ms) =>
    page.evaluate((by) => {
      for (const a of document.getAnimations()) {
        if (a.byHand) a.currentTime = Number(a.currentTime ?? 0) + by;
        else if (a.playState !== "paused") {
          a.pause();
          a.byHand = true;
        }
      }
    }, ms);
  const files = [];
  const take = async (n) => {
    // the first few change the most: the browser gets the time to draw them whole
    if (n < 10) await page.waitForTimeout(120);
    const file = join(dir, `${i}-${String(n).padStart(2, "0")}.png`);
    await (await finish(await page.screenshot(), look)).toFile(file);
    files.push(file);
  };
  await step(0);
  await take(0);
  await press(next);
  for (let n = 1; n <= STEPS; n++) {
    const ms = Math.round(n * STEP_MS) - Math.round((n - 1) * STEP_MS);
    await page.clock.runFor(ms);
    await step(ms);
    // the first picture after a press may be caught while the page moves to its new place
    if (n > 1) await take(n);
  }
  await ctx.close();
  return files;
}

for (const look of ["day", "night"]) {
  if (when && when !== look) continue;
  const dir = mkdtempSync(join(tmpdir(), "tutor-film-"));
  const hops = await Promise.all(TABS.map((_, i) => hop(look, i, dir)));
  const lines = hops.flatMap(([rest, ...moving]) => [
    `file '${rest}'\nduration ${REST}`,
    ...moving.map((file) => `file '${file}'\nduration ${1 / FPS}`),
  ]);
  const list = join(dir, "list.txt");
  writeFileSync(list, `${lines.join("\n")}\n`);
  await sharp(hops[0][0]).webp({ quality: 82 }).toFile(`${OUT}-${look}.webp`);
  const film = `${OUT}-${look}.mp4`;
  execFileSync("ffmpeg", [
    ..."-loglevel error -y -f concat -safe 0 -i".split(" "),
    list,
    ..."-an -vf".split(" "),
    `fps=${FPS},scale=${WIDTH}:-2:out_color_matrix=bt709:out_range=tv`,
    ..."-c:v libx264 -preset veryslow -crf 25 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart".split(
      " "
    ),
    film,
  ]);
  console.log(film);
}
await browser.close();
