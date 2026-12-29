// The pictures on the For tutors page (public/site/tutors/), taken from the real portals in dark mode: the
// tutor portal over a made-up roster (/dev/tutor-tour?sample=1) and a made-up student's Progress
// (/dev/shell?real=0). Each stands in one of the portal's own places. Run it again whenever one of
// these screens changes, then look at every picture.
// Usage: node scripts/dev/tutor-page-shots.mjs [names, comma separated] [desk|phone] [baseUrl]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const [only = "", device = "", base = "http://localhost:3000"] = process.argv.slice(2);
const OUT = "public/site/tutors";
mkdirSync(OUT, { recursive: true });

// always the same afternoon, so a retake at midnight shows no session at 11 PM
const NOW = "2026-12-22T14:30:00-08:00";
const TUTOR = `/dev/tutor-tour?sample=1&now=${Date.parse(NOW)}`;
/** place: the landscape it stands in, by the name of its folder in public/places. */
const SHOTS = {
  students: { path: `${TUTOR}&page=students`, place: "golden-steppe" },
  // the page ends with its buttons: My notes, further down, is left out of the picture
  prepare: {
    path: `${TUTOR}&student=sample-0`,
    place: "fjord",
    below: "section:has(#mine)",
    counts: "1430",
    only: "desk",
  },
  // the same page from its lesson down: what to teach next, beside the exam and the homework
  plan: {
    path: `${TUTOR}&student=sample-0`,
    place: "fjord",
    below: "section:has(#mine)",
    desk: { width: 1100, height: 711 },
    top: "[aria-label=Show]",
  },
  // the mistakes by skill, each with where it was made, and the first one open. The tools over the
  // question are not what the picture is about
  session: {
    path: `${TUTOR}&student=sample-0&session=review`,
    place: "island-lake",
    hide: "[role=toolbar][aria-label=Tools]",
  },
  parents: {
    path: `${TUTOR}&after=1&student=sample-0&view=statuses`,
    place: "lake",
    below: "section:has(#notes)",
    // from the parents' address down, on the narrowest phone: it stands in the hero, where its words are read
    phone: { width: 320, height: 701 },
    top: "section:has(> header > #write) label:has(input[type=email])",
  },
  progress: {
    path: "/dev/shell?real=0&page=progress",
    place: "blue-ridges",
    press: ["2 months"],
    // on a phone, the days practiced
    phoneTab: "Calendar",
  },
};
const SIZES = {
  // the MacBook's own screen shape (MacFrame.tsx)
  desk: { viewport: { width: 1240, height: 802 }, deviceScaleFactor: 1.8 },
  phone: {
    // the iPhone frame's own screen shape
    viewport: { width: 375, height: 822 },
    deviceScaleFactor: 2.4,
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
  for (const [name, shot] of Object.entries(SHOTS)) {
    if (only && !only.split(",").includes(name)) continue;
    if (shot.only && shot.only !== size) continue;
    const ctx = await browser.newContext({
      ...view,
      ...(shot[size] ? { viewport: shot[size] } : {}),
      colorScheme: "dark",
      timezoneId: "America/Los_Angeles",
    });
    await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: base }]);
    const page = await ctx.newPage();
    // it starts there and runs on, so numbers that count up reach their end
    await page.clock.install({ time: new Date(NOW) });
    // the strip along an iPhone's foot that its home bar has to itself
    if (size === "phone")
      await (
        await ctx.newCDPSession(page)
      ).send("Emulation.setSafeAreaInsetsOverride", {
        insets: { bottom: 16, bottomMax: 16 },
      });
    await page.goto(base + shot.path, { waitUntil: "domcontentloaded" });
    await page.addStyleTag({ content: HIDE });
    if (shot.hide) await page.addStyleTag({ content: `${shot.hide} { display: none !important }` });
    // the portal picks its landscape by the day (src/lib/places/today.ts); here each picture has its own
    await page.evaluate((name) => {
      for (const still of ["day", "night", "day-phone", "night-phone"])
        document.documentElement.style.setProperty(
          `--still-${still}`,
          `url(/places/${name}/still-${still}.webp)`
        );
    }, shot.place);
    await page.waitForTimeout(6000);
    // the calendar in the menu has read its date
    await page.waitForFunction(() =>
      [...document.querySelectorAll("svg text[data-move=pop]")].every((t) => t.textContent)
    );
    // the predicted score has counted up to its number
    if (shot.counts)
      await page.waitForFunction(
        (to) =>
          [...document.querySelectorAll("h2")].find((h) => h.textContent === "Predicted")
            ?.nextElementSibling?.textContent === to,
        shot.counts
      );
    for (const press of shot.press ?? [])
      // sent straight to the button: the made-up student's own is among the switches hidden above
      await page
        .getByRole("button", { name: press, includeHidden: true })
        .first()
        .dispatchEvent("click");
    if (size === "phone" && shot.phoneTab)
      await page.getByText(shot.phoneTab, { exact: true }).first().click();
    // a phone's captures stand in the iPhone frame, so the page starts under its Dynamic Island
    const inset = size === "phone" ? INSET : 0;
    if (inset) await page.addStyleTag({ content: `main { padding-top: ${inset}px !important }` });
    if (shot.below)
      await page.addStyleTag({ content: `${shot.below} { display: none !important }` });
    // a page that scrolls has the room to, whatever is left out
    if (shot.top) await page.addStyleTag({ content: "main { padding-bottom: 100vh !important }" });
    if (shot.top)
      await page.evaluate(
        ([sel, gap]) => {
          const at = document.querySelector(sel);
          if (!at) return;
          const top = window.scrollY + at.getBoundingClientRect().top - gap;
          window.scrollTo({ top, behavior: "instant" });
          // nothing of what stands over it peeks in at the top
          for (let el = at; el.parentElement && el.tagName !== "MAIN"; el = el.parentElement)
            for (let up = el.previousElementSibling; up; up = up.previousElementSibling)
              up.style.visibility = "hidden";
        },
        [shot.top, inset + 16]
      );
    await page.waitForTimeout(1600);
    // and the page ends behind the bar at the foot, so no edge of a panel shows under it
    if (size === "phone")
      await page.evaluate(() => {
        for (const el of document.querySelectorAll("main section")) {
          const { top, bottom } = el.getBoundingClientRect();
          const end = innerHeight - 70;
          if (bottom > end && top < end)
            el.style.maskImage = `linear-gradient(#000 ${end - top}px, transparent ${end - top + 24}px)`;
        }
      });
    const png = await page.screenshot();
    const file = `${OUT}/${name}-${size}.webp`;
    const { size: bytes } = await sharp(png).webp({ quality: 80 }).toFile(file);
    console.log(file, `${Math.round(bytes / 1024)} KB`);
    await ctx.close();
  }
}
await browser.close();
