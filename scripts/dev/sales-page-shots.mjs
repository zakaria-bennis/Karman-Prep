// The parent portal's panels on the SAT program page, cut out of the real portal by day and by night
// (ByMode.tsx): the predicted score, as a laptop and as a phone shows it, and what the student finished today. Only the
// panel is in the picture, with no ground: its glass is the page's (.pgm-panel in program-page.css). Run it again
// whenever one of them changes, then look at every picture.
//   public/site/program/week-<n>-<panel>-<day|night>.webp: Wyatt, a made-up student (src/app/dev/parent/wyatt.ts), on
//   three evenings of the nine weeks. The browser's clock is set to that evening, so every "tomorrow" is true.
// Usage: node scripts/dev/sales-page-shots.mjs [week-2,week-6,week-9] [score,score-phone,today] [baseUrl] [day|night]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { chromium } from "playwright";
import sharp from "sharp";

const [only = "", part = "", base = "http://localhost:3000", when = ""] = process.argv.slice(2);
const WEEKS = { "week-2": "2027-03-10", "week-6": "2027-04-07", "week-9": "2027-04-28" };
const hand = {
  viewport: { width: 390, height: 1300 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
};
/** Each panel: the portal's page it is on, words only it has, and the window it is taken in. */
const PANELS = {
  score: [
    "progress",
    "Predicted score",
    { viewport: { width: 1520, height: 983 }, deviceScaleFactor: 2 },
  ],
  "score-phone": ["progress", "Predicted score", hand],
  today: ["home", "Remind", hand],
};
/** Everything but the panel goes, and the panel's own glass with it. */
const CUT = `nextjs-portal { display: none !important }
  html, body { background: none !important }
  *, *::before, *::after { visibility: hidden !important; animation: none !important }
  [data-kept], [data-kept] *, [data-kept]::before, [data-kept]::after, [data-kept] *::before,
  [data-kept] *::after { visibility: visible !important }
  [data-kept] { background: none !important; box-shadow: none !important; border-color: transparent !important;
    backdrop-filter: none !important }`;

const browser = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}
);
for (const mode of ["day", "night"].filter((m) => !when || when === m))
  for (const [week, day] of Object.entries(WEEKS))
    for (const [panel, [path, words, view]] of Object.entries(PANELS)) {
      if (only && !only.split(",").includes(week)) continue;
      if (part && !part.split(",").includes(panel)) continue;
      const theme = mode === "day" ? "light" : "dark";
      const ctx = await browser.newContext({
        ...view,
        colorScheme: theme,
        reducedMotion: "reduce",
        timezoneId: "America/Chicago",
      });
      await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: base }]);
      // the kept light or dark choice, the portals' and the website's (src/lib/themes/portal-mode.ts): a page under
      // /dev reads the second
      await ctx.addInitScript((m) => {
        localStorage.setItem("karman-portal-mode", m);
        localStorage.setItem("karman-site-theme", m);
      }, theme);
      const page = await ctx.newPage();
      await page.clock.install({ time: new Date(`${day}T19:30:00-05:00`) });
      await page.goto(`${base}/dev/parent?case=wyatt&day=${day}&page=${path}`, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForTimeout(7000);
      const el = page.locator("main section", { hasText: words }).first();
      const clip = await el.boundingBox();
      await el.evaluate((e) => e.setAttribute("data-kept", ""));
      await page.addStyleTag({ content: CUT });
      await page.waitForTimeout(400);
      const png = await page.screenshot({ clip, omitBackground: true });
      const file = `public/site/program/${week}-${panel}-${mode}.webp`;
      const { size } = await sharp(png).webp({ quality: 80 }).toFile(file);
      console.log(
        file,
        Math.round(clip.width),
        Math.round(clip.height),
        `${Math.round(size / 1024)} KB`
      );
      await ctx.close();
    }
await browser.close();
