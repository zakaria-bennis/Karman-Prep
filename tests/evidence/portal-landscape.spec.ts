// Evidence for the portals' background (portal-evidence.yml, on demand and on this PR): the student's
// home (Today) and a quiz question, in dark and in light, at a laptop (1440x900), an
// iPad on its side (1180x820) and a phone (390x844); the words' contrast measured on the real pixels;
// a phone recording of the home scrolled down and back; and how many screen frames came late during
// that scroll. Run on this branch and on main so the two can be set side by side. The background is a
// live place (PortalPlace), which a driven browser draws only when asked (LIVE below).
//
// Unlike the E2E suite (playwright.config.ts NO_WEBGL), WebGL is on here, drawn in software
// (SwiftShader): a CI runner has no graphics card. So the frame counts are a floor for a phone, not a
// match: software drawing on a server is far slower than a phone's graphics chip, and it says nothing
// about Safari. The questions are the seeded invented ones (scripts/dev/seed-practice-math.ts).
//
// An exam question is not here: an exam needs a real exam form, which a fresh CI database does not
// have and which must never be photographed in this public repository. An exam's module is the same
// quiz screen on the same QuizWorld (ExamModule.tsx), so the quiz question stands for it. A quiz's
// ending is not played to either: with the landscape drawn in software, forty questions outlast the
// runner and once crashed its browser (2026-12-10). The ending sits on the same QuizWorld, and the
// E2E suite plays quizzes to their ending (end-screens.spec.ts).
//
// Every picture is saved before anything is checked, and the checks are soft.
import { expect, test as base, type Browser, type Page } from "@playwright/test";
import { writeFileSync, mkdirSync } from "node:fs";
import sharp from "sharp";

/** A browser for each test. A picture that hangs (`picture` below) can take the whole browser down with it,
 *  and the shared one then failed the next test before it began ("Failed to find browser context", main's
 *  quiz in the dark, 2026-12-22 and 23). */
const test = base.extend<{ own: Browser }>({
  own: async ({ playwright, launchOptions, headless }, give) => {
    const own = await playwright.chromium.launch({ headless, ...launchOptions });
    await give(own);
    // one that hangs may not close either
    await Promise.race([own.close().catch(() => {}), new Promise((r) => setTimeout(r, 10_000))]);
  },
  page: async ({ own, baseURL }, give) => {
    const context = await own.newContext({ baseURL });
    await give(await context.newPage());
  },
});
test.describe.configure({ retries: 0 });

const OUT = "portal-evidence";
const SIZES = [
  { name: "laptop-1440x900", width: 1440, height: 900 },
  { name: "ipad-1180x820", width: 1180, height: 820 },
  { name: "phone-390x844", width: 390, height: 844 },
] as const;
const LOOKS = ["dark", "light"] as const;
type Look = (typeof LOOKS)[number];

const measured: { screen: string; text: string; px: number; ratio: number; need: number }[] = [];

async function signIn(page: Page, look: Look) {
  // the live place, not its still picture, drawn without a graphics card (lib/places/stage.ts)
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).kpPlaceInTests = true;
    sessionStorage.setItem("karman:valley-soft", "1");
  });
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": "dev_seed_student_mid" },
    })
  );
  // the portal's own kept choice (lib/themes/portal-mode.ts MODE_KEY), which the quiz follows
  await page.addInitScript((m) => localStorage.setItem("karman-portal-mode", m), look);
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
  // a full-screen ask the portal shows once (the Streak saver and the like), answered as a student would
  const ask = page
    .locator('[role="dialog"][aria-modal="true"]')
    .filter({ has: page.getByRole("button", { name: /^(Later|Not now)$/ }) });
  await page.addLocatorHandler(ask.first(), (d) =>
    d
      .getByRole("button", { name: /^(Later|Not now)$/ })
      .first()
      .click()
  );
}

/** The background has drawn: the live place's first picture (PortalPlace marks data-painted), or its still
 *  picture after the wait. Up to 30 s; software WebGL is slow to compile its first program. */
async function backgroundIn(page: Page) {
  await page
    .waitForFunction(
      () => !!document.querySelector(".kp-backdrop[data-painted], [data-backdrop]"),
      null,
      { timeout: 30_000 }
    )
    .catch(() => {});
  await page.waitForTimeout(1200);
}

async function quiet(page: Page) {
  await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
}

const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (c: number[]) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Every visible line of words in view: its ink (through a canvas, so any colour syntax comes out as
 *  sRGB) against the darkest and lightest tenth of the pixels behind it, with every word hidden. */
async function contrast(page: Page, screen: string) {
  const lines = await page.evaluate(() => {
    const cv = document.createElement("canvas").getContext("2d")!;
    const rgb = (c: string) => {
      cv.fillStyle = "#000";
      cv.fillStyle = c;
      cv.clearRect(0, 0, 1, 1);
      cv.fillRect(0, 0, 1, 1);
      return Array.from(cv.getImageData(0, 0, 1, 1).data);
    };
    const out: {
      text: string;
      px: number;
      color: number[];
      x: number;
      y: number;
      w: number;
      h: number;
    }[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim()) continue;
      seen.add(el);
      if (el.closest("[aria-hidden='true'], nextjs-portal, script, style, svg")) continue;
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || Number(s.opacity) < 1) continue;
      let up: Element | null = el;
      let shown = true;
      for (; up && up !== document.body; up = up.parentElement)
        if (Number(getComputedStyle(up).opacity) < 1) shown = false;
      if (!shown) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight) continue;
      if (r.right < 0 || r.left > innerWidth) continue;
      const c = rgb(s.color);
      if (c[3] < 250) continue; // see-through ink: not judged here
      out.push({
        text: n.textContent.trim().slice(0, 50),
        px: parseFloat(s.fontSize),
        color: c.slice(0, 3),
        x: Math.max(0, r.left),
        y: Math.max(0, r.top),
        w: Math.min(innerWidth, r.right) - Math.max(0, r.left),
        h: Math.min(innerHeight, r.bottom) - Math.max(0, r.top),
      });
    }
    return out;
  });
  const hide = await page.addStyleTag({
    content:
      "body *{transition:none!important;color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}",
  });
  await page.waitForTimeout(300);
  const width = page.viewportSize()!.width;
  const shot = await picture(page);
  await hide.evaluate((n) => (n as HTMLElement).remove());
  if (!shot) return;
  const { data, info } = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
  const k = info.width / width;
  for (const t of lines) {
    const px: number[][] = [];
    for (let y = Math.floor((t.y + t.h * 0.2) * k); y < Math.floor((t.y + t.h * 0.85) * k); y += 2)
      for (let x = Math.floor(t.x * k); x < Math.floor((t.x + t.w) * k); x += 3) {
        if (x >= info.width || y >= info.height) continue;
        const i = (y * info.width + x) * info.channels;
        px.push([data[i], data[i + 1], data[i + 2]]);
      }
    if (px.length < 4) continue;
    px.sort((a, b) => lum(a) - lum(b));
    const ink = lum(t.color);
    const worst = Math.min(
      ratio(ink, lum(px[Math.floor(px.length * 0.1)])),
      ratio(ink, lum(px[Math.floor(px.length * 0.9)]))
    );
    // large words (24 px, or about 19 px bold, rounded to 24 here) need 3 to 1; the rest 4.5
    measured.push({
      screen,
      text: t.text,
      px: t.px,
      ratio: +worst.toFixed(2),
      need: t.px >= 24 ? 3 : 4.5,
    });
  }
}

/** Pictures that could not be taken in time: listed in missed.json and the log, and the run goes on. */
const missed: string[] = [];

/** One picture, or null after a minute: a screenshot that never finishes (2026-12-10, the quiz screen on
 *  main and on this branch alike) must not eat the whole test's time and every picture after it. */
async function picture(page: Page, path?: string): Promise<Buffer | null> {
  try {
    return await page.screenshot({ path, timeout: 60_000, animations: "disabled" });
  } catch (error) {
    missed.push(`${path ?? "contrast picture"}: ${String(error).split("\n")[0]}`);
    console.log(`[evidence] no picture: ${missed.at(-1)}`);
    return null;
  }
}

async function shoot(page: Page, name: string, measure: boolean) {
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.waitForTimeout(800);
    await quiet(page);
    const shot = await picture(page, `${OUT}/${name}-${size.name}.png`);
    // one that hangs, the next sizes of the same screen would too: move on to the next screen
    if (!shot) break;
    console.log(`[evidence] picture ${name}-${size.name}`);
    if (measure) await contrast(page, `${name} ${size.name}`);
  }
}

/** The Library's way to a Math Endless run, up to its start page (as end-screens.spec.ts). */
async function startEndless(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/student?page=library");
  // the "before" pictures are of main, whose sign may open the subject's whole page at once
  const ready = page.locator("[data-ready]");
  await expect(ready).toBeVisible();
  const whole = ready.getByRole("button", { name: "Full library, Math" });
  if (await whole.isVisible()) await whole.click();
  else await ready.getByRole("button", { name: /^Math/ }).first().click();
  // main's page of a subject was three on a phone, with the ways to practice on the second
  const practice = page.getByRole("button", { name: "Practice", exact: true });
  const endless = page.getByRole("button", { name: /^Endless/ }).first();
  // whichever of the two this page has, once it has opened: asked at once, main's was never seen
  await expect
    .poll(async () => (await practice.isVisible()) || (await endless.isVisible()), {
      timeout: 60_000,
    })
    .toBe(true);
  if (await practice.isVisible()) await practice.click();
  await endless.click();
  const start = page.getByRole("button", { name: /^Start endless/ }).first();
  await expect(start).toBeVisible({ timeout: 60_000 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await start.click();
}

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));
test.afterAll(() => {
  measured.sort((a, b) => a.ratio / a.need - b.ratio / b.need);
  writeFileSync(`${OUT}/contrast.json`, JSON.stringify(measured, null, 1));
  writeFileSync(`${OUT}/missed.json`, JSON.stringify(missed, null, 1));
  // in the log too, so the numbers can be read without downloading the artifact
  for (const m of measured.slice(0, 12))
    console.log(`[evidence] contrast ${m.ratio} (needs ${m.need}) ${m.screen}: ${m.text}`);
  console.log(`[evidence] ${measured.length} lines measured, ${missed.length} pictures missed`);
});

for (const look of LOOKS) {
  test(`home and a quiz question, ${look}`, async ({ page }) => {
    test.setTimeout(600_000);
    await signIn(page, look);
    // the home (Today): the plan's own first page
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/dashboard/student?night=${look === "dark" ? 1 : 0}`);
    await backgroundIn(page);
    await shoot(page, `today-${look}`, true);

    await startEndless(page);
    await expect(
      page
        .getByRole("radiogroup", { name: "Answer choices" })
        .or(page.locator("#quiz-numeric-answer"))
        .first()
    ).toBeVisible({ timeout: 60_000 });
    await backgroundIn(page);
    await shoot(page, `quiz-${look}`, true);

    const fails = measured.filter((m) => m.screen.includes(look) && m.ratio < m.need);
    // A report, not a gate: the measure reads every word's box, so words on their own chip or
    // button (Start endless at 1.0, "of", Library) score low on main and on this branch alike.
    // Compare the two sides' numbers in the log and in contrast.json.
    test.info().annotations.push({ type: "contrast", description: JSON.stringify(fails) });
    console.log(`[evidence] ${fails.length} words under their contrast, ${look}`);
  });
}

test("the home on a phone, scrolled down and back, recorded, with late frames counted", async ({
  own,
  baseURL,
}) => {
  test.setTimeout(240_000);
  const context = await own.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    recordVideo: { dir: `${OUT}/video`, size: { width: 390, height: 844 } },
  });
  const page = await context.newPage();
  await signIn(page, "dark");
  await page.goto("/dashboard/student?night=1");
  await backgroundIn(page);
  await quiet(page);
  // every screen frame's time, from here
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[] };
    w.__frames = [];
    const tick = (t: number) => {
      w.__frames.push(t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.waitForTimeout(3000); // at rest
  const room = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (const dir of [1, -1]) {
    const t0 = Date.now();
    for (;;) {
      const done = Math.min(1, (Date.now() - t0) / 5000);
      await page.evaluate(
        (y) => window.scrollTo(0, y),
        dir === 1 ? room * done : room * (1 - done)
      );
      if (done >= 1) break;
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(1000);
  }
  const frames = await page.evaluate(() => (window as unknown as { __frames: number[] }).__frames);
  const gaps = frames.slice(1).map((t, i) => t - frames[i]);
  const late = gaps.filter((g) => g > 20).length;
  const backdrop = await page.evaluate(() =>
    document.querySelector(".kp-backdrop")
      ? "landscape"
      : document.querySelector("[data-backdrop]")
        ? "film"
        : "none"
  );
  const report = {
    backdrop,
    scrollRoom: room,
    frames: gaps.length,
    lateOver20ms: late,
    lateShare: +(late / Math.max(1, gaps.length)).toFixed(3),
    framesPerSecond: +((gaps.length / (frames.at(-1)! - frames[0])) * 1000).toFixed(1),
    worstGapMs: Math.round(Math.max(...gaps)),
  };
  writeFileSync(`${OUT}/frames-phone-today-dark.json`, JSON.stringify(report, null, 1));
  console.log(`[evidence] frames ${JSON.stringify(report)}`);
  test.info().annotations.push({ type: "frames", description: JSON.stringify(report) });
  const video = page.video();
  await context.close();
  await video?.saveAs(`${OUT}/today-phone-dark-scroll.webm`);
});
