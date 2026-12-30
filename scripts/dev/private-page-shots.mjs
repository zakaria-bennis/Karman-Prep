// The pictures at the top of the Private tutoring page (public/site/private/): what a tutor sees of one made-up
// student before a session, taken from the real tutor portal (/dev/tutor-tour?sample=1) by day and by night. Run it
// again whenever that screen changes, then look at every picture.
// Usage: node scripts/dev/private-page-shots.mjs [baseUrl]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const [base = "http://localhost:3000"] = process.argv.slice(2);
const OUT = "public/site/private";
mkdirSync(OUT, { recursive: true });
const NOW = "2027-03-09T16:30:00-06:00";
const PATH = `/dev/tutor-tour?sample=1&now=${Date.parse(NOW)}&student=sample-0`;
/** The panels in the picture, cut out together with nothing round them. */
const PARTS = ["main section:has(h2:text-is('Next lesson'))", "main section:has(#mine)"];
/** The landscape behind the glass (a folder in public/places), softened. By day it is only its warm ground (`part`:
 *  left, top, width and height, as shares of the picture), since the page round it is snow and blue sky
 *  (founder, 2026-12-29), in a paler gold (`tone`) than the buttons on it. */
const PLACE = {
  day: {
    name: "golden-steppe",
    part: [0, 0.62, 1, 0.38],
    tone: { saturation: 0.55, brightness: 1.25 },
  },
  night: { name: "winter-valley", part: [0, 0, 1, 1], tone: { saturation: 1 } },
};
const SOFT = 24;
const SIZES = {
  desk: { viewport: { width: 1300, height: 1100 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 390, height: 1300 }, deviceScaleFactor: 2.5, isMobile: true },
};
const HIDE = `nextjs-portal, nav, [aria-label="Demo switches"] { display: none !important }`;

const browser = await chromium.launch({
  args: ["--disable-3d-apis"],
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
});
const take = async (size, mode) => {
  const ctx = await browser.newContext({
    ...SIZES[size],
    colorScheme: mode === "day" ? "light" : "dark",
    timezoneId: "America/Chicago",
  });
  await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: base }]);
  // the kept light or dark choice, the portals' and the website's (src/lib/themes/portal-mode.ts): a page
  // under /dev reads the second
  await ctx.addInitScript(
    (m) => {
      localStorage.setItem("karman-portal-mode", m);
      localStorage.setItem("karman-site-theme", m);
    },
    mode === "day" ? "light" : "dark"
  );
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(NOW) });
  const { name: place, part, tone } = PLACE[mode];
  await page.route(`**/places/${place}/still-*.webp`, async (route) => {
    const file = `public${new URL(route.request().url()).pathname}`;
    const { width: w, height: h } = await sharp(file).metadata();
    const [left, top, width, height] = [w, h, w, h].map((n, i) => Math.floor(n * part[i]));
    const body = await sharp(file)
      .extract({ left, top, width, height })
      .blur(SOFT)
      .modulate(tone)
      .webp({ quality: 95 })
      .toBuffer();
    await route.fulfill({ body, contentType: "image/webp" });
  });
  await page.goto(base + PATH + (mode === "day" ? "&night=0" : ""), {
    waitUntil: "domcontentloaded",
  });
  await page.addStyleTag({ content: HIDE });
  // the portal picks its landscape by the day (src/lib/places/today.ts)
  await page.evaluate((name) => {
    for (const still of ["day", "night", "day-phone", "night-phone"])
      document.documentElement.style.setProperty(
        `--still-${still}`,
        `url(/places/${name}/still-${still}.webp)`
      );
  }, place);
  // a dev server builds the page at its first visit
  await page.locator(PARTS[1]).first().waitFor({ timeout: 120_000 });
  await page.waitForTimeout(7000);
  const boxes = await Promise.all(PARTS.map((p) => page.locator(p).first().boundingBox()));
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const clip = {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
  const file = `${OUT}/knows-${size}-${mode}.webp`;
  await sharp(await page.screenshot({ clip }))
    .webp({ quality: 82 })
    .toFile(file);
  console.log(file, Math.round(clip.width), Math.round(clip.height));
  await ctx.close();
};
await Promise.all(
  Object.keys(SIZES).flatMap((size) => Object.keys(PLACE).map((mode) => take(size, mode)))
);
await browser.close();
