// The three screens in the SAT Program page's opening (OpeningScreens.tsx), taken from the real portal by day and by
// night: a day of homework, the class chat and the parent's Home. Run it again whenever one of them changes, then
// look at every picture.
//   The portal's design pages are drawn over made-up people, each page for a week of its own. Side by side here they
// must tell of one student, one tutor and one evening (Wyatt's, src/app/dev/parent/wyatt.ts), so SAME_DAY puts that
// week's names and numbers on the homework and the chat before the picture.
// Usage: node scripts/dev/program-open-shots.mjs [homework,class,parent] [desk|phone] [baseUrl] [day|night]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { chromium } from "playwright";
import sharp from "sharp";

const [only = "", device = "", base = "http://localhost:3000", when = ""] = process.argv.slice(2);
/** A Wednesday evening of week 6, when a parent looks, and that afternoon, before the student has begun. */
const NOW = "2027-04-07T19:30:00-05:00";
const BEFORE = "2027-04-07T15:30:00-05:00";
const STUDENT = "/dev/shell?real=0&plan=cohort&demo=0";

/** The shape of the MacBook's screen (MacFrame.tsx), and of the picture on a phone (.pgm-bare). */
const desk = (width) => ({ width, height: Math.round(width / 1.543) });
const PHONE = { width: 390, height: 730 };
const SAVED = { desk: 1720, phone: 1000 };

async function day(page) {
  // the day's Challenge question lies over the page until it is put off
  const later = page.getByRole("button", { name: "Later", exact: true });
  if (await later.count()) await later.first().click();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Day", exact: true }).first().click();
}
async function thread(page) {
  const open = page.locator("section[aria-label='Class chat']");
  const row = page.locator("section[aria-label='Chats'] button", { hasText: "Class chat" });
  await open.or(row).first().waitFor({ timeout: 60000 });
  if (!(await open.count())) await row.first().click();
}
const SHOTS = {
  homework: { path: `${STUDENT}&page=homework`, desk: desk(1240), act: day, at: BEFORE },
  class: { path: `${STUDENT}&page=chat`, desk: desk(1000), act: thread },
  parent: { path: "/dev/parent?case=wyatt&day=2027-04-07&page=home", desk: desk(1000) },
};

/** Runs in the page. short: the chat ends at the tutor's answer, so the whole question is in view on a phone. */
function SAME_DAY(short) {
  const swap = [
    [/\bWeek 3\b/g, "Week 6"],
    [/\bweek 3\b/g, "week 6"],
    [/\b([Ee])xam 3\b/g, "$1xam 6"],
    [/\bexam 2\b/g, "exam 5"],
    [/\bElena\b/g, "Jordan"],
    // his class is at 6 (CLASSES in wyatt.ts), and so is the time left until it
    [/\b7:00 PM\b/g, "6:00 PM"],
    [/\b1d 03h\b/g, "1d 02h"],
  ];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode;
    const t = swap.reduce((s, [a, b]) => s.replace(a, b), n.data);
    if (t !== n.data) n.data = t;
  }
  // the day's own pieces are the ones in the parent's Today: Circle equations, then Transitions
  const [one, two] = document.querySelectorAll("main li [data-work]");
  if (two) {
    one.querySelector("b").textContent = "Circle equations";
    two.dataset.kind = "rw";
    two.querySelector("b").textContent = "Transitions";
    two.querySelector("small").textContent = "8 questions";
    two.querySelector("svg").replaceWith(one.querySelector("svg").cloneNode(true));
  }
  // a phone's menu floats over the page: nothing half hidden shows round it
  if (innerWidth < 500)
    for (const el of document.querySelectorAll("main *")) {
      if (el.closest("nav") || el.querySelector("nav")) continue;
      const { top, bottom } = el.getBoundingClientRect();
      if (top > innerHeight - 92 && bottom > innerHeight - 80) el.style.visibility = "hidden";
    }
  if (!short) return;
  const said = (el) => el?.querySelector?.("button[aria-label]")?.getAttribute("aria-label") ?? "";
  let last = [...document.querySelectorAll("section button[aria-label]")].find((b) =>
    b.getAttribute("aria-label").includes("Good instinct")
  );
  while (last && !said(last.nextElementSibling).startsWith("Leo")) last = last.parentElement;
  while (last?.nextElementSibling) last.nextElementSibling.remove();
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--disable-3d-apis"],
});
for (const [name, shot] of Object.entries(SHOTS))
  for (const size of ["desk", "phone"])
    for (const mode of ["day", "night"]) {
      if (only && !only.split(",").includes(name)) continue;
      if ((device && device !== size) || (when && when !== mode)) continue;
      const theme = mode === "day" ? "light" : "dark";
      const phone = size === "phone";
      const ctx = await browser.newContext({
        viewport: phone ? PHONE : shot.desk,
        deviceScaleFactor: phone ? 3 : 2,
        isMobile: phone,
        hasTouch: phone,
        colorScheme: theme,
        timezoneId: "America/Chicago",
        reducedMotion: "reduce",
      });
      await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: base }]);
      await ctx.addInitScript((m) => {
        localStorage.setItem("karman-portal-mode", m);
        localStorage.setItem("karman-site-theme", m);
        // the same place behind all of them (src/lib/places/places.ts)
        const set = () => document.documentElement?.setAttribute("data-kp-place", "4");
        new MutationObserver((_, o) => (set(), document.body && o.disconnect())).observe(document, {
          childList: true,
          subtree: true,
        });
      }, theme);
      const page = await ctx.newPage();
      // the chat stays the made-up class: its live list is never answered
      await page.route("**/api/chat/**", () => {});
      await page.clock.install({ time: new Date(shot.at ?? NOW) });
      const night = shot.path.startsWith("/dev/shell") ? `&night=${mode === "day" ? 0 : 1}` : "";
      await page.goto(base + shot.path + night, { waitUntil: "domcontentloaded", timeout: 120000 });
      await page.addStyleTag({
        content: `nextjs-portal, [aria-label="Demo switches"] { display: none !important }
          *, *::before, *::after { caret-color: transparent !important }`,
      });
      await page.waitForTimeout(6000);
      await shot.act?.(page);
      await page.waitForTimeout(1200);
      // the countdown would write its own time back
      await page.clock.pauseAt(new Date(Date.parse(shot.at ?? NOW) + 60_000));
      await page.evaluate(SAME_DAY, phone && name === "class");
      await page.waitForTimeout(500);
      const shown = await page.screenshot();
      // a narrower one for phones with fewer dots (program/on-phone.ts)
      if (phone)
        await sharp(shown)
          .resize(760)
          .webp({ quality: 78 })
          .toFile(`public/site/program/open-${name}-phone-narrow-${mode}.webp`);
      const file = `public/site/program/open-${name}-${size}-${mode}.webp`;
      const {
        width,
        height,
        size: bytes,
      } = await sharp(shown).resize(SAVED[size]).webp({ quality: 78 }).toFile(file);
      console.log(file, width, height, `${Math.round(bytes / 1024)} KB`);
      await ctx.close();
    }
await browser.close();
