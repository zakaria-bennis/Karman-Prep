// The pictures on the For tutors page (public/site/tutors/), taken from the real portals in dark mode: the
// tutor portal over a made-up roster (/dev/tutor-tour?sample=1) and a made-up student's Progress
// (/dev/shell?real=0). Each stands in its own place of the portal's night film. Run it again whenever one of
// these screens changes, then look at every picture.
// Usage: node scripts/dev/tutor-page-shots.mjs [names, comma separated] [desk|phone] [baseUrl]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const [only = "", device = "", base = "http://localhost:3000"] = process.argv.slice(2);
const OUT = "public/site/tutors";
mkdirSync(OUT, { recursive: true });

const TUTOR = "/dev/tutor-tour?sample=1";
/** Wide enough for the graph beside its question, and for every column of Students. */
const WIDE = { viewport: { width: 1240, height: 802 }, deviceScaleFactor: 1.8 };
/** place: which of the night film's five it stands in (src/lib/film/clips.ts). */
const SHOTS = {
  students: { path: `${TUTOR}&page=students`, place: 4, desk: WIDE },
  prepare: { path: `${TUTOR}&student=sample-0`, place: 1 },
  session: {
    path: `${TUTOR}&student=sample-0&session=review`,
    place: 2,
    press: ["Show answer"],
    desk: WIDE,
  },
  parents: {
    path: `${TUTOR}&after=1&student=sample-0&view=statuses`,
    place: 3,
    // a desktop from the form's own top, a phone from the words
    hide: "section:has(> header > #write) > div > :first-child",
    top: { desk: "section:has(> header > #write)", phone: 'textarea[aria-label="Status"]' },
  },
  progress: { path: "/dev/shell?real=0&page=progress", place: 0, press: ["2 months"] },
};
const SIZES = {
  // the MacBook's own screen shape (MacFrame.tsx)
  desk: { viewport: { width: 1104, height: 714 }, deviceScaleFactor: 2 },
  phone: {
    viewport: { width: 440, height: 956 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
};
const HIDE = `nextjs-portal, [aria-label="Demo switches"] { display: none !important }
  *, *::before, *::after { caret-color: transparent !important }`;

/** The height of the iPhone frame's Dynamic Island and the air round it, in the page's own pixels. */
const INSET = 54;

const browser = await chromium.launch({
  args: ["--disable-3d-apis"],
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
});
for (const [size, view] of Object.entries(SIZES)) {
  if (device && device !== size) continue;
  for (const [name, shot] of Object.entries(SHOTS)) {
    if (only && !only.split(",").includes(name)) continue;
    const ctx = await browser.newContext({
      ...(shot[size] ?? view),
      colorScheme: "dark",
      timezoneId: "America/Los_Angeles",
    });
    await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: base }]);
    // the attribute the portal's boot script sets on a real visit (src/lib/themes/portal-mode.ts)
    await ctx.addInitScript((place) => {
      const set = () => document.documentElement?.setAttribute("data-kp-visit", String(place));
      new MutationObserver((_, o) => (set(), document.body && o.disconnect())).observe(document, {
        childList: true,
        subtree: true,
      });
    }, shot.place);
    const page = await ctx.newPage();
    await page.goto(base + shot.path, { waitUntil: "domcontentloaded" });
    await page.addStyleTag({ content: HIDE });
    await page.waitForTimeout(6000);
    for (const press of shot.press ?? [])
      // sent straight to the button: the made-up student's own is among the switches hidden above
      await page
        .getByRole("button", { name: press, includeHidden: true })
        .first()
        .dispatchEvent("click");
    // a phone's captures stand in the iPhone frame, so the page starts under its Dynamic Island
    const inset = size === "phone" ? INSET : 0;
    if (inset) await page.addStyleTag({ content: `main { padding-top: ${inset}px !important }` });
    if (inset && shot.hide)
      await page.addStyleTag({ content: `${shot.hide} { visibility: hidden !important }` });
    if (shot.top)
      await page.evaluate(
        ([sel, gap]) => {
          const at = document.querySelector(sel)?.getBoundingClientRect().top ?? 0;
          window.scrollTo({ top: window.scrollY + at - gap, behavior: "instant" });
        },
        [shot.top[size], inset ? inset + 92 : 16]
      );
    await page.waitForTimeout(1600);
    const png = await page.screenshot();
    const file = `${OUT}/${name}-${size}.webp`;
    const { size: bytes } = await sharp(png).webp({ quality: 80 }).toFile(file);
    console.log(file, `${Math.round(bytes / 1024)} KB`);
    await ctx.close();
  }
}
await browser.close();
