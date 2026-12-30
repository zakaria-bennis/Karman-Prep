// The pictures on the For tutors page (public/site/tutors/), taken from the real portals: the tutor portal
// over a made-up roster (/dev/tutor-tour?sample=1) and a made-up student's Progress (/dev/shell?real=0).
// Two kinds: whole screens, which stand in a MacBook or an iPhone, each in one of the portal's own places
// (SHOTS); and panels on their own, each by day and by night, all lifted from one place so they share a
// light, with clear corners of one size (PANELS). Run it again whenever one of these screens changes, then
// look at every picture. The film on the opening's phone is scripts/dev/tutor-film.mjs.
// Usage: node scripts/dev/tutor-page-shots.mjs [names, comma separated] [desk|phone] [baseUrl]
//        with the dev server running; needs Playwright's Chromium, or CHROMIUM=<path to one>.
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const [only = "", device = "", base = "http://localhost:3000"] = process.argv.slice(2);
const OUT = "public/site/tutors";
/** The website shows each picture in its own light or dark (src/components/site/ByMode.tsx). */
const LOOKS = ["day", "night"];
mkdirSync(OUT, { recursive: true });

// always the same afternoon, so a retake at midnight shows no session at 11 PM
const NOW = "2026-12-22T14:30:00-08:00";
const TUTOR = `/dev/tutor-tour?sample=1&now=${Date.parse(NOW)}`;
/** place: the landscape it stands in, by the name of its folder in public/places. */
const SHOTS = {
  // the page ends with its buttons: My notes, further down, is left out of the picture
  prepare: {
    path: `${TUTOR}&student=sample-0`,
    place: "fjord",
    below: "section:has(#mine)",
    counts: "1430",
    only: "desk",
  },
  // the status email to the parents, over the button that sends it: the third point's phone. The letter's box
  // shows `lines` of it, down to the last one before the signature (`after`: the lines left below)
  update: {
    path: `${TUTOR}&after=1&student=sample-0&view=statuses`,
    place: "lake",
    below: "section:has(#notes)",
    only: "phone",
    phone: { width: 320, height: 701 },
    top: "section:has(> header > #write) textarea",
    lines: 15,
    after: 3,
  },
};
/** The panels on their own. `take`: how each begins, or what it is called. `wide` and `narrow`: the window
 *  they are laid out in, for a laptop and for a phone. */
const PLACE = "sharp-peak";
/** Its picture is softened first: with nothing round a panel, its own edge would show the bare rock. */
const SOFT = 24;
const PANELS = {
  plan: { path: `${TUTOR}&student=sample-0`, take: ["Next lesson"], width: 640 },
  // the mistakes by skill, each with where it was made, and one of them open beside them
  mistakes: {
    path: `${TUTOR}&student=sample-0&session=review`,
    take: ["Wyatt's mistakes", "Question"],
    phoneTake: ["Wyatt's mistakes"],
    press: ["Problem-Solving and Data Analysis", "Time trial, question 7", "Show answer"],
    height: 596,
    hide: "[role=toolbar][aria-label=Tools]",
  },
  // every column of the table needs the wider window
  students: {
    path: `${TUTOR}&page=students`,
    take: ["On your code"],
    window: 1200,
    width: 1010,
    rows: 5,
  },
  // the days practiced, beside what was done in them: six numbers, each a piece of its own (`pieces`)
  practice: {
    path: "/dev/shell?real=0&page=progress",
    take: ["Activity", "Calendar"],
    press: ["2 months"],
    tab: "Calendar",
    pair: { width: 944, height: 611 },
    pieces: "button",
  },
  // the tutor's week on Schedule, wide enough for its seven days
  week: {
    path: `${TUTOR}&page=schedule`,
    take: ["Week"],
    window: 1200,
    width: 1010,
    // the empty foot of the board is left out
    height: 427,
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

/** How a panel is laid out for each device: the window, the width it is shown at on the page, and there the
 *  radius of its corners, one for every panel. */
const PANEL_SIZES = {
  desk: { viewport: { width: 1060, height: 1000 }, deviceScaleFactor: 2, shown: 860 },
  phone: {
    viewport: { width: 375, height: 1000 },
    deviceScaleFactor: 2.6,
    isMobile: true,
    hasTouch: true,
    shown: 345,
  },
};
const CORNER = 20;
/** Where a panel starts in its window, so each lies over the same part of the landscape. */
const PANEL_TOP = 40;

const browser = await chromium.launch({
  args: ["--disable-3d-apis"],
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
});

/** The portal's page, settled, in the look and the landscape asked for. */
async function open(shot, view, look, place, soft) {
  const ctx = await browser.newContext({
    ...view,
    colorScheme: look === "day" ? "light" : "dark",
    timezoneId: "America/Los_Angeles",
  });
  await ctx.addCookies([{ name: "karman_replay_consent", value: "no", url: base }]);
  // the kept light or dark choice, the portals' and the website's (src/lib/themes/portal-mode.ts)
  await ctx.addInitScript(
    (mode) => {
      localStorage.setItem("karman-portal-mode", mode);
      localStorage.setItem("karman-site-theme", mode);
    },
    look === "day" ? "light" : "dark"
  );
  const page = await ctx.newPage();
  // it starts there and runs on, so numbers that count up reach their end
  await page.clock.install({ time: new Date(NOW) });
  // the strip along an iPhone's foot that its home bar has to itself
  if (view.isMobile)
    await (
      await ctx.newCDPSession(page)
    ).send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: 16, bottomMax: 16 } });
  if (soft)
    await page.route(`**/places/${place}/still-*.webp`, async (route) => {
      const file = `public${new URL(route.request().url()).pathname}`;
      const body = await sharp(file).blur(soft).webp({ quality: 95 }).toBuffer();
      await route.fulfill({ body, contentType: "image/webp" });
    });
  await page.goto(`${base}${shot.path}${look === "day" ? "&night=0" : ""}`, {
    waitUntil: "domcontentloaded",
  });
  await page.addStyleTag({ content: HIDE });
  if (shot.hide) await page.addStyleTag({ content: `${shot.hide} { display: none !important }` });
  // the portal picks its landscape by the day (src/lib/places/today.ts); here each picture has its own
  await page.evaluate((name) => {
    for (const still of ["day", "night", "day-phone", "night-phone"])
      document.documentElement.style.setProperty(
        `--still-${still}`,
        `url(/places/${name}/still-${still}.webp)`
      );
  }, place);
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
  if (view.isMobile && shot.tab) await page.getByText(shot.tab, { exact: true }).first().click();
  return page;
}

async function save(png, file) {
  const { size: bytes } = await png.webp({ quality: 82, alphaQuality: 100 }).toFile(file);
  console.log(file, `${Math.round(bytes / 1024)} KB`);
}

/** A whole screen, for a MacBook or an iPhone. */
async function screen(name, shot, size, look) {
  const view = { ...SIZES[size], ...(shot[size] ? { viewport: shot[size] } : {}) };
  const page = await open(shot, view, look, shot.place);
  // a phone's captures stand in the iPhone frame, so the page starts under its Dynamic Island
  const inset = size === "phone" ? INSET : 0;
  if (inset) await page.addStyleTag({ content: `main { padding-top: ${inset}px !important }` });
  if (shot.below) await page.addStyleTag({ content: `${shot.below} { display: none !important }` });
  if (shot.top) {
    // a page that scrolls has the room to, whatever is left out
    await page.addStyleTag({ content: "main { padding-bottom: 100vh !important }" });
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
  }
  if (shot.lines)
    await page.evaluate(
      ([sel, lines, after]) => {
        const el = document.querySelector(sel);
        const { lineHeight, paddingTop, paddingBottom } = getComputedStyle(el);
        const line = parseFloat(lineHeight);
        const pad = parseFloat(paddingTop) + parseFloat(paddingBottom);
        // by whole lines, so none is cut in half
        el.style.height = `${lines * line + pad + 2}px`;
        el.style.minHeight = "0";
        el.style.maxHeight = "none";
        el.scrollTop = el.scrollHeight - el.clientHeight - after * line;
      },
      [shot.top, shot.lines, shot.after]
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
  const file = `${OUT}/${name}-${size}-${look}.webp`;
  await save(sharp(await page.screenshot()), file);
  await page.context().close();
}

/** One panel, or two that belong together, on their own: everything round them is clear. */
async function panel(name, shot, size, look) {
  const { shown, ...view } = PANEL_SIZES[size];
  const desk = size === "desk";
  if (desk && shot.window) view.viewport = { ...view.viewport, width: shot.window };
  const page = await open(shot, view, look, PLACE, SOFT);
  await page.addStyleTag({ content: "main { padding-bottom: 100vh !important }" });
  // two panels the portal has in different places are stood side by side, at one height
  if (desk && shot.pair)
    await page.evaluate(
      ([take, { width, height }]) => {
        const row = document.createElement("div");
        row.style.cssText = `display: grid; grid-template-columns: 1fr 1fr; gap: 12px; width: ${width}px; height: ${height}px`;
        const on = take.map((t) => document.querySelector(`main section[aria-label="${t}"]`));
        // on the page's own board, outside the score they stood in
        row.style.gridColumn = "1 / -1";
        on[1].parentElement.parentElement.prepend(row);
        row.append(...on);
        for (const el of on) Object.assign(el.style, { height: "100%", minHeight: "0" });
        const list = on[0].querySelector("ul");
        Object.assign(list.style, { height: "100%", gridAutoRows: "1fr" });
      },
      [shot.take, shot.pair]
    );
  await page.waitForTimeout(1200);
  const boxes = await page.evaluate(
    ([take, width, height, rows, top, corner, shown, pieces]) => {
      const all = [...document.querySelectorAll("main section, main nav")];
      const found = take.map((t) =>
        all.find((el) => (el.getAttribute("aria-label") ?? el.textContent.trim()).startsWith(t))
      );
      const on = found.filter((el) => el?.getClientRects().length);
      if (width) on[0].style.width = `${width}px`;
      // on a phone the longest list ends sooner
      if (rows) [...on[0].querySelectorAll("button")].slice(rows).forEach((el) => el.remove());
      // nothing else of the page is over or beside them: the menus, the other panels
      for (const el of document.querySelectorAll("section, nav, footer, header, aside"))
        if (!on.some((o) => el.contains(o) || o.contains(el))) el.style.visibility = "hidden";
      for (const el of on)
        if (height) Object.assign(el.style, { height, minHeight: 0, maxHeight: "none" });
      const at = on[0].getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + at.top - top, behavior: "instant" });
      const wide = Math.max(...on.map((el) => el.getBoundingClientRect().right)) - at.left;
      const radius = (corner * wide) / shown;
      // a panel with no ground of its own is cut out by its pieces
      const cut = on.flatMap((el, i) =>
        pieces && i === 0 ? [...el.querySelectorAll(pieces)] : [el]
      );
      for (const el of cut) el.style.borderRadius = `${radius}px`;
      return cut.map((el) => {
        const { left, top: y, width: w, height: h } = el.getBoundingClientRect();
        return { x: left, y, w, h, radius };
      });
    },
    [
      (!desk && shot.phoneTake) || shot.take,
      desk ? shot.width : 0,
      shot.height && (desk ? `${shot.height}px` : "auto"),
      desk ? 0 : shot.rows,
      PANEL_TOP,
      CORNER,
      shown,
      desk ? shot.pieces : "",
    ]
  );
  await page.waitForTimeout(2500);
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const clip = {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
  const shotPng = await page.screenshot({ clip });
  const k = view.deviceScaleFactor;
  const { width, height } = await sharp(shotPng).metadata();
  const cut = boxes
    .map(
      (b) =>
        `<rect x="${(b.x - x) * k}" y="${(b.y - y) * k}" width="${b.w * k}" height="${b.h * k}" rx="${b.radius * k}"/>`
    )
    .join("");
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${cut}</svg>`
  );
  const masked = await sharp(shotPng)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  console.log(name, size, look, JSON.stringify(boxes.map((b) => [b.w, b.h].map(Math.round))));
  await save(sharp(masked), `${OUT}/${name}-${size}-${look}.webp`);
  await page.context().close();
}

const wanted = (name) => !only || only.split(",").includes(name);
for (const size of ["desk", "phone"]) {
  if (device && device !== size) continue;
  for (const [name, shot] of Object.entries(SHOTS))
    if (wanted(name) && (!shot.only || shot.only === size))
      for (const look of LOOKS) await screen(name, shot, size, look);
  for (const [name, shot] of Object.entries(PANELS))
    if (wanted(name)) for (const look of LOOKS) await panel(name, shot, size, look);
}
await browser.close();
