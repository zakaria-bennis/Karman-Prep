// The portal's pictures on two sales pages, taken from the real portals in dark mode. Run it again whenever
// one of these screens changes, then look at every picture.
//   SAT program (public/site/program/): the parent portal over Wyatt, a made-up student
//     (src/app/dev/parent/wyatt.ts), on three evenings of the nine weeks. The browser's clock is set to
//     that evening, so every "tomorrow" is true.
//   Private tutoring (public/site/private/): the student portal's Schedule page over its made-up student.
// Usage: node scripts/dev/sales-page-shots.mjs [week-2,week-6,week-9,schedule] [desk|phone] [baseUrl]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const [only = "", device = "", base = "http://localhost:3000"] = process.argv.slice(2);
const wyatt = (name, day) => ({
  out: "program",
  name,
  day,
  place: 4,
  path: (size) => `/dev/parent?case=wyatt&day=${day}&page=${size === "desk" ? "home" : "progress"}`,
});
/** place: which of the portal's places it stands in (src/lib/places/places.ts). */
const SHOTS = [
  wyatt("week-2", "2027-03-10"),
  wyatt("week-6", "2027-04-07"),
  wyatt("week-9", "2027-04-28"),
  {
    out: "private",
    name: "schedule",
    // the made-up student's SAT is 20 days ahead: from this evening that is a real one, March 6
    day: "2027-02-14",
    place: 2,
    path: () => "/dev/shell?real=0&demo=0&plan=private&page=schedule&pack=20",
  },
];
const SIZES = {
  // the MacBook's own screen shape (MacFrame.tsx)
  desk: { viewport: { width: 1240, height: 802 }, deviceScaleFactor: 1.6 },
  // the iPhone frame's own screen shape
  phone: {
    viewport: { width: 375, height: 822 },
    deviceScaleFactor: 1.8,
    isMobile: true,
    hasTouch: true,
  },
};
const HIDE = `nextjs-portal, [aria-label="Demo switches"] { display: none !important }
  *, *::before, *::after { caret-color: transparent !important }`;
/** The height of the iPhone frame's Dynamic Island and the air round it, in the page's own pixels. */
const INSET = 46;

const browser = await chromium.launch({
  args: ["--disable-3d-apis"],
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
});
for (const [size, view] of Object.entries(SIZES)) {
  if (device && device !== size) continue;
  for (const shot of SHOTS) {
    if (only && !only.split(",").includes(shot.name)) continue;
    const ctx = await browser.newContext({
      ...view,
      colorScheme: "dark",
      timezoneId: "America/Chicago",
    });
    await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: base }]);
    // the attribute the portal's boot script sets (src/lib/themes/portal-mode.ts)
    await ctx.addInitScript((place) => {
      const set = () => document.documentElement?.setAttribute("data-kp-place", String(place));
      new MutationObserver((_, o) => (set(), document.body && o.disconnect())).observe(document, {
        childList: true,
        subtree: true,
      });
    }, shot.place);
    const page = await ctx.newPage();
    if (shot.day) await page.clock.install({ time: new Date(`${shot.day}T19:30:00-05:00`) });
    if (size === "phone")
      await (
        await ctx.newCDPSession(page)
      ).send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 16, bottomMax: 16 } });
    await page.goto(base + shot.path(size), {
      waitUntil: "domcontentloaded",
    });
    await page.addStyleTag({ content: HIDE });
    if (size === "phone")
      await page.addStyleTag({ content: `main { padding-top: ${INSET}px !important }` });
    await page.waitForTimeout(9000);
    // the day's challenge asks for a moment first: it is put off, as a student would
    const later = page.getByRole("button", { name: "Later", exact: true });
    if (await later.isVisible()) {
      await later.click();
      await page.waitForTimeout(2500);
    }
    const png = await page.screenshot();
    mkdirSync(`public/site/${shot.out}`, { recursive: true });
    const file = `public/site/${shot.out}/${shot.name}-${size}.webp`;
    const { size: bytes } = await sharp(png).webp({ quality: 78 }).toFile(file);
    console.log(file, `${Math.round(bytes / 1024)} KB`);
    await ctx.close();
  }
}
await browser.close();
