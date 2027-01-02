// The words come with the page (phone speed, 2027-01-02). On the founder's phone pages stood half empty: they were sent
// without their words, which came only once the page's code had arrived, seconds later on a slow line.
//
// On a phone, each page is opened twice: with its code refused, which is all a slow phone has at first, and whole.
//   - the words of the first must be at least 80 of every 100 of the second's
//   - what moves by itself on the second adds up to 0.1 or less
// The address that does not exist is not here: the dev server skips the middleware that draws it
// (src/middleware-unknown.test.ts and src/app/(site)/[...missing]/page.test.tsx). How long each page takes on a slow
// phone is measured by hand: scripts/dev/site-speed/phone-load.mjs --check.
import { devices, expect, test, type Page } from "@playwright/test";

test.describe.configure({ retries: 0 });
test.setTimeout(90_000);

const ENOUGH = 0.8;
const MAX_JUMP = 0.1;
const PAGES: { name: string; path: string; who?: string }[] = [
  { name: "home", path: "/" },
  { name: "pricing", path: "/pricing" },
  { name: "program", path: "/program" },
  { name: "student Today", path: "/dashboard/student", who: "dev_seed_student_pro" },
  {
    name: "student Progress",
    path: "/dashboard/student?page=progress",
    who: "dev_seed_student_pro",
  },
  { name: "Mistake Log", path: "/dashboard/student?page=mistakes", who: "dev_seed_student_pro" },
  { name: "parent Home", path: "/dashboard/parent", who: "dev_seed_parent" },
  { name: "parent Progress", path: "/dashboard/parent?page=progress", who: "dev_seed_parent" },
];

/** How many letters of the page's own words can be read, menus and windows over the page left out. */
const letters = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector("main") ?? document.body;
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let n = 0;
    for (let at = walk.nextNode(); at; at = walk.nextNode()) {
      const el = at.parentElement;
      if (!el || el.closest('script, style, noscript, nav, [role="dialog"], [aria-hidden="true"]'))
        continue;
      if (el.checkVisibility({ visibilityProperty: true })) n += at.textContent?.trim().length ?? 0;
    }
    return n;
  });

// the server draws a phone's pages for a browser that says it is one
test.use({
  userAgent: devices["iPhone 13"].userAgent,
  viewport: { width: 390, height: 664 },
  isMobile: true,
  hasTouch: true,
  timezoneId: "America/Chicago",
});

for (const { name, path, who } of PAGES)
  test(`the words come with the page: ${name}`, async ({ context }) => {
    if (who) {
      const sign = await context.newPage();
      // and a whole visit before this one, so that the account keeps the phone's time zone (useKeepZone.ts)
      await sign.goto(`/dev/as?who=${who}&to=${path.split("?")[0]}`, { timeout: 60_000 });
      await sign.waitForLoadState("networkidle");
      await sign.close();
    }
    const first = await context.newPage();
    await first.route(/\/_next\/static\/.*\.js(\?.*)?$/, (route) => route.abort());
    await first.goto(path, { waitUntil: "load", timeout: 60_000 });
    await first.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'), null, {
      timeout: 15_000,
    });
    const sent = await letters(first);
    await first.close();

    const page = await context.newPage();
    await page.addInitScript(() => {
      const w = window as unknown as { __jump: number };
      w.__jump = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[])
          if (!e.hadRecentInput) w.__jump += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(path, { waitUntil: "load", timeout: 60_000 });
    await page.waitForTimeout(4000);
    const settled = await letters(page);
    const jump = await page.evaluate(() => (window as unknown as { __jump: number }).__jump);
    console.log(`${name}: ${sent} letters sent, ${settled} settled, jump ${jump.toFixed(3)}`);
    expect(settled, "the page shows words").toBeGreaterThan(40);
    expect.soft(sent / settled, "words sent with the page").toBeGreaterThanOrEqual(ENOUGH);
    expect.soft(jump, "what moved by itself").toBeLessThanOrEqual(MAX_JUMP);
  });
