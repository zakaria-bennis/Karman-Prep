// Walks the student portal through its worst moments on a phone, a tablet and a desktop, and keeps a
// picture and a note of each: the connection dropping on a page, a page asked for with no connection,
// the connection coming back, a quiz that is slow to open, a quiz started with no connection, a quiz
// open when the connection drops, and pages that do not exist.
//
// It needs a dev server started with NEXT_PUBLIC_KP_SW=1 (so the offline page is kept) and the seeded
// test accounts (npm run seed:dev). It starts today's challenge on the account it acts as.
// Usage: node scripts/dev/bad-moments-walk.mjs <outDir> [baseUrl] [device,device]
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const out = process.argv[2] ?? "tmp/bad-moments";
const base = process.argv[3] ?? "http://localhost:3477";
const only = process.argv[4]?.split(",");

const DEVICES = {
  phone: {
    who: "dev_seed_student_stuck",
    context: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    },
  },
  tablet: {
    who: "dev_seed_student_fresh",
    context: {
      viewport: { width: 820, height: 1180 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    },
  },
  desktop: {
    who: "dev_seed_student_mid",
    context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  },
};
const HIDE_DEV = `nextjs-portal{display:none!important}`;
const SLOW_MS = 16000;

const browser = await chromium.launch(process.env.PW_BUNDLED ? {} : { channel: "chrome" });
const report = {};

for (const [device, { who, context }] of Object.entries(DEVICES)) {
  if (only && !only.includes(device)) continue;
  const dir = `${out}/${device}`;
  mkdirSync(dir, { recursive: true });
  const notes = [];
  const errors = [];
  const ctx = await browser.newContext({ ...context, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  let n = 0;
  const shot = async (name, note = {}) => {
    n += 1;
    const file = `${String(n).padStart(2, "0")}-${name}.png`;
    await page.addStyleTag({ content: HIDE_DEV }).catch(() => undefined);
    await page.screenshot({ path: `${dir}/${file}` }).catch(() => undefined);
    const seen = await page
      .evaluate(() => ({
        url: location.pathname + location.search,
        title: document.title,
        notice: document.querySelector(".kp-conn")?.getAttribute("data-notice") ?? null,
        said: [...document.querySelectorAll('[role="status"]:not([aria-hidden]),[role="alert"]')]
          .map((el) => el.textContent?.replace(/\s+/g, " ").trim().slice(0, 140))
          .filter(Boolean),
        sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
      }))
      .catch((e) => ({ failed: String(e.message).slice(0, 120) }));
    notes.push({ file, ...seen, ...note });
  };
  // presses the first of these buttons that is on screen; says whether one was
  const press = async (...names) => {
    for (const name of names) {
      const button = page
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .first();
      if (!(await button.isVisible().catch(() => false))) continue;
      await button.click({ timeout: 5000 }).catch(() => undefined);
      return true;
    }
    return false;
  };
  // today's challenge opens from its card or, once the card was seen, from its banner
  const startChallenge = () => press("Take it on", "Start the challenge question");

  try {
    // 1. the portal, with the offline page kept on the device
    await page.goto(`${base}/dev/as?who=${who}&to=/dashboard/student`, { waitUntil: "load" });
    await page.waitForTimeout(4000);
    const kept = await page
      .evaluate(() =>
        Promise.race([
          navigator.serviceWorker.ready.then(() => caches.match("/offline.html")).then(Boolean),
          new Promise((done) => setTimeout(() => done(false), 8000)),
        ])
      )
      .catch(() => false);
    // a brand-new account is asked its SAT date first: answer it, so the walk is of the portal itself
    const answered = await press("Not sure yet");
    await page.waitForTimeout(answered ? 2500 : 0);
    await shot("portal", { offlinePageKept: kept, answeredWelcome: answered });

    // 2. the connection drops while a page is open
    await ctx.setOffline(true);
    await page.waitForTimeout(1500);
    await shot("connection-drops");

    // 3. moving around the portal with no connection
    const moved = await press("Progress");
    await page.waitForTimeout(2500);
    await shot("offline-moving-around", { pressedProgress: moved });

    // 4. a page asked for with no connection
    await page.goto(`${base}/dashboard/student?page=progress`).catch(() => undefined);
    await page.waitForTimeout(1500);
    await shot("offline-page-asked-for");

    // 5. the connection comes back: the page asked for should arrive by itself
    await ctx.setOffline(false);
    await page.waitForTimeout(9000);
    await shot("connection-back");

    // 6. a quiz that is slow to open
    await page.goto(`${base}/dashboard/student`, { waitUntil: "load" });
    await page.waitForTimeout(3500);
    await page.route("**/*", (route) =>
      route.request().method() === "POST"
        ? setTimeout(() => route.continue().catch(() => undefined), SLOW_MS)
        : route.continue()
    );
    const started = await startChallenge();
    await page.waitForTimeout(9500);
    await shot("slow-start", { pressedStart: started });
    const wentBack = await press("Back");
    await page.waitForTimeout(1200);
    await shot("slow-start-after-back", { pressedBack: wentBack });
    await page.unroute("**/*");
    await page.waitForTimeout(SLOW_MS);

    // 7. a quiz started with no connection, then the connection returns
    await ctx.setOffline(true);
    const startedOffline = await startChallenge();
    await page.waitForTimeout(3000);
    await shot("offline-start", { pressedStart: startedOffline });
    await ctx.setOffline(false);
    await page.waitForTimeout(6000);
    await shot("offline-start-connection-back");

    // 8. the connection drops with a quiz open
    await ctx.setOffline(true);
    await page.waitForTimeout(1500);
    await shot("quiz-open-connection-drops");
    await ctx.setOffline(false);
    await page.waitForTimeout(3200);
    await shot("quiz-open-connection-back");

    // 9. pages that do not exist
    await page.goto(`${base}/learn/set/not-a-real-skill`, { waitUntil: "load" }).catch(() => {});
    await page.waitForTimeout(3000);
    await shot("app-page-missing");
    await page.goto(`${base}/a-page-that-is-not-here`, { waitUntil: "load" }).catch(() => {});
    await page.waitForTimeout(3000);
    await shot("site-page-missing");
  } catch (e) {
    notes.push({ stopped: String(e.message).slice(0, 300) });
  }
  report[device] = { notes, errors: [...new Set(errors)].slice(0, 12) };
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
