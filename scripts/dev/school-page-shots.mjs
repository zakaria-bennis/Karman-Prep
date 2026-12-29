// The pictures on the Schools page (public/site/school/), taken from the real school portal by day and by
// night (ByMode.tsx): a teacher's Today, on a laptop and on a phone, over the made-up Riverton High of seed-school.mjs (run
// that first, on a local database). Take them again whenever Today changes, then look at both.
// Usage: node scripts/dev/school-page-shots.mjs [baseUrl] [day|night]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const [base = "http://127.0.0.1:3000", when = ""] = process.argv.slice(2);
const OUT = "public/site/school";
const TEACHER = "dev_seed_riverton_teacher";
mkdirSync(OUT, { recursive: true });

/** place: the landscape it stands in, by the name of its folder in public/places. */
const SHOTS = [
  // the MacBook's own screen shape (MacFrame.tsx), small enough that Today fills it
  {
    name: "today-desk",
    place: "fjord",
    view: { viewport: { width: 1040, height: 673 }, deviceScaleFactor: 2.1 },
  },
  // the iPhone frame's own screen shape
  {
    name: "today-phone",
    place: "lake",
    view: {
      viewport: { width: 375, height: 822 },
      deviceScaleFactor: 2.4,
      isMobile: true,
      hasTouch: true,
    },
  },
];
/** The height of the iPhone frame's Dynamic Island and the air round it, in the page's own pixels. */
const INSET = 46;

const browser = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}
);
await Promise.all(
  ["day", "night"]
    .filter((mode) => !when || when === mode)
    .flatMap((mode) => SHOTS.map((shot) => ({ ...shot, mode })))
    .map(async ({ name, place, view, mode }) => {
      const phone = !!view.isMobile;
      const ctx = await browser.newContext({
        ...view,
        colorScheme: mode === "day" ? "light" : "dark",
        timezoneId: "America/Chicago",
      });
      await ctx.addCookies([
        { name: "karman_replay_consent", value: "no", url: base },
        { name: "kp-dev-as", value: TEACHER, url: base },
      ]);
      // the kept light or dark choice, the portals' and the website's (src/lib/themes/portal-mode.ts): a page under
      // /dev reads the second
      await ctx.addInitScript(
        (m) => {
          localStorage.setItem("karman-portal-mode", m);
          localStorage.setItem("karman-site-theme", m);
        },
        mode === "day" ? "light" : "dark"
      );
      const page = await ctx.newPage();
      if (phone)
        await (
          await ctx.newCDPSession(page)
        ).send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 16, bottomMax: 16 } });
      await page.goto(`${base}/school`, { waitUntil: "domcontentloaded" });
      await page.addStyleTag({
        content: `nextjs-portal { display: none !important }${
          phone ? ` main { padding-top: ${INSET}px !important }` : ""
        }`,
      });
      // the portal picks its landscape by the day (src/lib/places/today.ts); here each picture has its own
      await page.evaluate((at) => {
        for (const still of ["day", "night", "day-phone", "night-phone"])
          document.documentElement.style.setProperty(
            `--still-${still}`,
            `url(/places/${at}/still-${still}.webp)`
          );
      }, place);
      await page.waitForTimeout(6000);
      const file = `${OUT}/${name}-${mode}.webp`;
      const { size } = await sharp(await page.screenshot())
        .webp({ quality: 80 })
        .toFile(file);
      console.log(file, `${Math.round(size / 1024)} KB`);
      await ctx.close();
    })
);
await browser.close();
