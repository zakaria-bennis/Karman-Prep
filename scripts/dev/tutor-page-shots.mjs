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
  },
  // one mistake being worked through: two words highlighted, and the shift drawn on the graph. A phone's
  // picture starts at the tools
  session: {
    path: `${TUTOR}&student=sample-0&session=review`,
    place: "island-lake",
    top: "[role=toolbar][aria-label=Tools]",
    work: true,
  },
  parents: {
    path: `${TUTOR}&after=1&student=sample-0&view=statuses`,
    place: "lake",
    below: "section:has(#notes)",
    // from the parents' address down, on the narrowest phone: it stands in the hero, where its words are read
    phone: { width: 320, height: 701 },
    top: "section:has(> header > #write) label:has(input[type=email])",
  },
  progress: { path: "/dev/shell?real=0&page=progress", place: "blue-ridges", press: ["2 months"] },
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

/** Works the question as two people would: the highlighter over "minimum value", then the pencil on the graph,
 *  an arrow up from the lowest point (2, -3) to (2, 2) and "+5" beside it. */
async function work(page) {
  await page.getByRole("button", { name: "Highlight" }).click();
  await page.evaluate(() => {
    const walk = document.createTreeWalker(
      document.querySelector("[data-quiz-shell]"),
      NodeFilter.SHOW_TEXT
    );
    const words = "minimum value";
    while (walk.nextNode()) {
      const from = walk.currentNode.data.indexOf(words);
      if (from < 0) continue;
      const range = document.createRange();
      range.setStart(walk.currentNode, from);
      range.setEnd(walk.currentNode, from + words.length);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      walk.currentNode.parentElement.dispatchEvent(
        new PointerEvent("pointerup", { bubbles: true })
      );
      return;
    }
  });
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Pencil", exact: true }).click();
  await page.waitForTimeout(900);
  await page.getByRole("radio", { name: "Red" }).click();
  // the graph's own corners: x and y both run from -4 to 8
  const box = await page.evaluate(() => {
    const curve = [...document.querySelectorAll("[data-quiz-shell] svg")].sort(
      (a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width
    )[0];
    const lines = [...curve.querySelectorAll("line, path")]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 200 || r.height > 200);
    return {
      left: Math.min(...lines.map((r) => r.left)),
      right: Math.max(...lines.map((r) => r.right)),
      top: Math.min(...lines.map((r) => r.top)),
      bottom: Math.max(...lines.map((r) => r.bottom)),
    };
  });
  const at = ([x, y]) => [
    box.left + ((x + 4) / 12) * (box.right - box.left),
    box.bottom - ((y + 4) / 12) * (box.bottom - box.top),
  ];
  for (const stroke of [
    [
      [2, -2.8],
      [2.02, -1],
      [1.98, 0.6],
      [2, 1.9],
    ],
    [
      [1.6, 1.3],
      [2, 2],
      [2.4, 1.3],
    ],
    [
      [2.55, 0.9],
      [3.05, 0.9],
    ],
    [
      [2.8, 1.25],
      [2.8, 0.55],
    ],
    [
      [3.75, 1.4],
      [3.32, 1.4],
      [3.28, 0.98],
      [3.6, 1],
      [3.75, 0.72],
      [3.6, 0.45],
      [3.25, 0.5],
    ],
  ]) {
    await page.mouse.move(...at(stroke[0]));
    await page.mouse.down();
    for (const p of stroke.slice(1)) await page.mouse.move(...at(p), { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(700);
  }
}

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
    const ctx = await browser.newContext({
      ...view,
      ...(size === "phone" && shot.phone ? { viewport: shot.phone } : {}),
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
        // the tools stay under the Dynamic Island as the page scrolls
        insets: { bottom: 16, bottomMax: 16, ...(shot.work && { top: INSET, topMax: INSET }) },
      });
    await page.goto(base + shot.path, { waitUntil: "domcontentloaded" });
    await page.addStyleTag({ content: HIDE });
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
    // a phone's captures stand in the iPhone frame, so the page starts under its Dynamic Island
    const inset = size === "phone" ? INSET : 0;
    if (inset) await page.addStyleTag({ content: `main { padding-top: ${inset}px !important }` });
    // a page that scrolls keeps the room of what is left out, or it could not scroll that far
    if (!inset && shot.below)
      await page.addStyleTag({
        content: `${shot.below} { ${shot.top ? "visibility: hidden" : "display: none"} !important }`,
      });
    if (shot.top && !(shot.work && !inset))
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
    if (shot.work) {
      await work(page);
      // on a phone the pencil's tray stands over the question: put away, both kinds of mark show
      if (inset) await page.keyboard.press("Escape");
    }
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
