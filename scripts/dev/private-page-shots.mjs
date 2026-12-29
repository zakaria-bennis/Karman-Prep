// The pictures on the Private tutoring page (public/site/private/), taken from the real portals over made-up people,
// by day and by night: what a tutor sees of one student before a session (/dev/tutor-tour?sample=1), and the tutor's
// notes in that student's parent portal (/dev/parent?case=private). Run it again whenever one of these screens
// changes, then look at every picture.
// Usage: node scripts/dev/private-page-shots.mjs [baseUrl]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const [base = "http://localhost:3000"] = process.argv.slice(2);
const OUT = "public/site/private";
mkdirSync(OUT, { recursive: true });
const NOW = "2027-03-09T16:30:00-06:00";
/** parts: the panels in the picture, cut out together with nothing round them. */
const SHOTS = {
  knows: {
    path: `/dev/tutor-tour?sample=1&now=${Date.parse(NOW)}&student=sample-0`,
    parts: ["main section:has(h2:text-is('Next lesson'))", "main section:has(#mine)"],
  },
  notes: {
    path: "/dev/parent?case=private&page=chat",
    parts: ["main [aria-label='Notes']"],
    // narrow, so its words are read at the size they stand on the page
    desk: { width: 540, height: 1100 },
  },
};
const SIZES = {
  desk: { viewport: { width: 1300, height: 1100 }, deviceScaleFactor: 2 },
  phone: { viewport: { width: 390, height: 1300 }, deviceScaleFactor: 2.5, isMobile: true },
};
const HIDE = `nextjs-portal, nav, [aria-label="Demo switches"] { display: none !important }`;

const browser = await chromium.launch({
  args: ["--disable-3d-apis"],
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
});
const take = async (name, size, mode) => {
  const { path, parts, desk } = SHOTS[name];
  const ctx = await browser.newContext({
    ...SIZES[size],
    ...(size === "desk" && desk ? { viewport: desk } : {}),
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
  const night = mode === "day" && name === "knows" ? "&night=0" : "";
  await page.goto(base + path + night, { waitUntil: "domcontentloaded" });
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(7000);
  const boxes = await Promise.all(parts.map((p) => page.locator(p).first().boundingBox()));
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const clip = {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
  const file = `${OUT}/${name}-${size}-${mode}.webp`;
  await sharp(await page.screenshot({ clip }))
    .webp({ quality: 82 })
    .toFile(file);
  console.log(file, Math.round(clip.width), Math.round(clip.height));
  await ctx.close();
};
await Promise.all(
  Object.keys(SHOTS).flatMap((name) =>
    Object.keys(SIZES).flatMap((size) => ["day", "night"].map((mode) => take(name, size, mode)))
  )
);
await browser.close();
