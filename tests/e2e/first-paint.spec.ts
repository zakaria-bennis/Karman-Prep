// The student portal's first paint is already its settled layout, at a laptop's width and a phone's
// (2026-12-09). The server cannot know the screen, so whatever it draws must be what the screen
// settles on once the page's scripts have run: nothing jumps (the founder's rule).
//
// For the Library's first screen (the home), Rewards, Settings and Progress, at 1440 x 900 (a mouse) and
// 390 x 844 (touch), night and day, on the invented seed student (dev_seed_student_mid, Pro), signed in through /dev/as:
//   1. first paint: the server's page alone. The page's own scripts are refused (a route), so nothing
//      hydrates and the drawing stays as the server sent it; the test can still measure it.
//   2. settled: the same page with its scripts, through load, the portal's own "ready" mark (the
//      desktop rail's data-rail, the phone bar's data-placed, set once it has measured itself) and the network going quiet. Layout
//      shifts with no input near them are summed from the first one (a buffered observer added
//      before the page's scripts).
// Then, all saved and printed before anything is checked (soft checks):
//   - the shifts add up to 0.02 or less;
//   - the menu shows the same items in both, and the page shows the same panels and the same pager;
//   - at 1440 the menu is a rail at the left and no pager shows; at 390 it is a bar at the bottom;
//   - one "Portal" navigation is exposed, every button it exposes is one that shows, and on a laptop
//     the profile is its last;
//   - the page's heading reads the same (Account on a laptop names its open folder from the first
//     paint), and on Account exactly one heading and at most one way back are exposed to a screen
//     reader and the Tab key, at either width, before and after scripts (Heading.tsx draws both
//     while the screen is not known).
// A menu item drawn again (new nodes) never counts as a shift, so the item lists are what catch a
// swapped menu. The Library's first screen brings its words in once its sky is built (the page's
// scripts), so only its menu is compared. Progress shows its days in the student's own clock, so on a
// computer, and on a phone in another time zone than the one kept, its panels wait for the browser
// (FirstDraw.tsx): on Progress the menu, the heading and the shifts are compared, not the panels
// (first-words.spec.ts has those of a phone). The other portals' menus: first-paint-navs.spec.ts.
//
// Pictures: portal-screens/first-paint/, uploaded with the portal pictures (e2e.yml). The page shows no
// question text.
import { expect, test, type Browser, type Page } from "@playwright/test";

// a first-try failure must never pass unseen on a retry
test.describe.configure({ retries: 0 });
// every test here is done in about 12 s on main (CI, 2026-12-09); 60 s is the most one may take, and
// every wait inside has its own shorter limit, so a stuck page fails in seconds with its name
test.setTimeout(60_000);

const SIZES = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, touch: false },
  { name: "phone", viewport: { width: 390, height: 844 }, touch: true },
] as const;
const PAGES = ["library", "rewards", "account", "progress"] as const;
const LOOKS = [
  ["night", "1"],
  ["day", "0"],
] as const;
const DIR = "portal-screens/first-paint";
const MAX_SHIFT = 0.02;

/** What a visitor can see: the menu's items, the pager, the page's panels (named sections and
 *  headings), the menu's box, and what the accessibility tree exposes in the menu. */
interface Look {
  nav: string[];
  pager: boolean;
  panels: string[];
  box: { x: number; y: number; width: number; height: number } | null;
  /** the page's heading as shown: "Account" or, inside a page, "Account / Profile" */
  heading: string[];
  /** where the menu's lens (the lit glass under the current item) shows, to the pixel; null if not */
  lens: { x: number; y: number; width: number } | null;
}

/** The headings and ways back a screen reader and the Tab key meet in the page (hidden ones are not
 *  in the accessibility tree). */
async function exposedHeads(page: Page) {
  const main = page.getByRole("main");
  return {
    h1: await main.getByRole("heading", { level: 1 }).allTextContents(),
    back: await main.getByRole("button", { name: /^Back to / }).count(),
  };
}

async function read(page: Page): Promise<Look> {
  // the menu's entrance (shell.module.css "settle": it rises 6px out of opacity 0 in 0.22 s) runs
  // with or without scripts: the menu is read once it is done, or a read on its first frame finds it
  // see-through and 6px low. Never waited on for more than 3 s: an animation that never ends must not
  // hold the suite (the same wait as first-paint-navs.spec.ts)
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        (document.querySelector('nav[aria-label="Portal"]')?.getAnimations() ?? []).map(
          (a) => a.finished
        )
      ).catch(() => undefined),
      new Promise((done) => setTimeout(done, 3000)),
    ])
  );
  return page.evaluate(() => {
    const shows = (el: Element) =>
      el.checkVisibility({ visibilityProperty: true }) &&
      el.getBoundingClientRect().width > 0 &&
      el.getBoundingClientRect().height > 0;
    const nav = document.querySelector('nav[aria-label="Portal"]');
    const r = nav?.getBoundingClientRect();
    const main = document.querySelector("main") ?? document.body;
    return {
      nav: nav
        ? [...nav.querySelectorAll("button")]
            // the bar's items out of view are see-through and hidden from screen readers
            .filter(
              (b) =>
                shows(b) &&
                b.checkVisibility({ opacityProperty: true }) &&
                !b.closest('[aria-hidden="true"]')
            )
            .map((b) => b.getAttribute("aria-label") ?? "")
        : [],
      pager: [...main.querySelectorAll('[role="group"][aria-label="Page"]')].some(shows),
      // a prompt the page opens by itself (the Challenge question) is the page's scripts' doing
      panels: [...main.querySelectorAll("section[aria-label], h2")]
        .filter((el) => shows(el) && !el.closest('[role="dialog"]'))
        .map((el) =>
          el.tagName === "H2"
            ? `h2 ${el.textContent?.trim()}`
            : (el.getAttribute("aria-label") ?? "")
        ),
      box: r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null,
      // the menu's one piece of glass, the lens, is its items' sibling. Its place is read in the menu's own box: the menu's entrance (a short rise) may still be under
      // way at first paint, and moves the menu as a whole
      lens: (() => {
        const li = [...(nav?.querySelectorAll(":scope > ul > li:not([data-item])") ?? [])].find(
          (el) => shows(el) && el.checkVisibility({ opacityProperty: true })
        );
        const b = li?.getBoundingClientRect();
        return b && r
          ? { x: Math.round(b.x - r.x), y: Math.round(b.y - r.y), width: Math.round(b.width) }
          : null;
      })(),
      heading: [...main.querySelectorAll("h1")]
        .filter((h) => shows(h) && !h.closest('[role="dialog"]'))
        .map((h) => {
          const from = h
            .closest("[data-page-bar]")
            ?.querySelector(":scope > button, :scope > a")
            ?.textContent?.trim();
          return `${from ? `${from} / ` : ""}${h.textContent?.trim()}`;
        }),
    };
  });
}

/** The dev server's issues badge: a student never sees it. */
const quiet = (page: Page) =>
  page.addStyleTag({ content: "nextjs-portal { display: none !important; }" }).catch(() => {});

async function signedIn(browser: Browser, size: (typeof SIZES)[number]) {
  const context = await browser.newContext({
    viewport: size.viewport,
    isMobile: size.touch,
    hasTouch: size.touch,
  });
  const page = await context.newPage();
  await page.goto("/dev/as?who=dev_seed_student_mid&to=/dashboard/student", { timeout: 30_000 });
  // a first build of the portal under next dev takes about 20 s on a CI runner
  await expect(page).toHaveURL(/\/dashboard\/student/, { timeout: 30_000 });
  await page.close();
  return context;
}

for (const size of SIZES) {
  for (const tab of PAGES) {
    test(`first paint is the settled layout: ${tab} at ${size.name}`, async ({ browser }) => {
      const context = await signedIn(browser, size);
      for (const [look, night] of LOOKS) {
        const url = `/dashboard/student?page=${tab}&night=${night}`;
        const name = `${size.name}-${tab}-${look}`;

        // 1. the server's page alone
        const first = await context.newPage();
        await first.route(/\/_next\/static\/.*\.js(\?.*)?$/, (route) => route.abort());
        await first.goto(url, { waitUntil: "load", timeout: 30_000 });
        // the server streams a lazy page into a hidden holder that React's own inline script (not
        // refused) moves into place: wait until none is left
        await first.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'), null, {
          timeout: 15_000,
        });
        await first.evaluate(() =>
          Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 3000))])
        );
        const before = await read(first);
        const headsFirst = await exposedHeads(first);
        // what the server's page carries for the other width: the panels a phone does not show, raw
        // and compressed (gzip, measured on its own, so an upper bound), beside the whole page
        const html = await first.evaluate(async () => {
          const gz = async (t: string) =>
            (
              await new Response(
                new Blob([t]).stream().pipeThrough(new CompressionStream("gzip"))
              ).arrayBuffer()
            ).byteLength;
          const off = "[data-panel]:not([data-on])";
          const extra = [...document.querySelectorAll(off)]
            .filter((el) => !el.parentElement?.closest(off))
            .map((el) => el.outerHTML)
            .join("");
          const page = document.documentElement.outerHTML;
          return {
            extra: new Blob([extra]).size,
            extraGz: await gz(extra),
            page: new Blob([page]).size,
            pageGz: await gz(page),
          };
        });
        await first.screenshot({ path: `${DIR}/${name}-1-first.png` });
        await first.close();

        // 2. the page with its scripts, settled
        const page = await context.newPage();
        await page.addInitScript(() => {
          const w = window as unknown as { __shift: number; __shifts: string[] };
          w.__shift = 0;
          w.__shifts = [];
          new PerformanceObserver((list) => {
            for (const e of list.getEntries() as unknown as {
              value: number;
              hadRecentInput: boolean;
              startTime: number;
              sources?: { node?: Node | null }[];
            }[]) {
              if (e.hadRecentInput) continue;
              w.__shift += e.value;
              const who = (e.sources ?? [])
                .map((s) => {
                  const el = s.node as Element | null;
                  if (!el || !("tagName" in el)) return "?";
                  const label = el.getAttribute("aria-label");
                  const cls = typeof el.className === "string" ? el.className.split(" ")[0] : "";
                  return `${el.tagName.toLowerCase()}${label ? `[${label}]` : cls ? `.${cls}` : ""}`;
                })
                .join(", ");
              w.__shifts.push(`${e.value.toFixed(4)} at ${Math.round(e.startTime)} ms: ${who}`);
            }
          }).observe({ type: "layout-shift", buffered: true });
        });
        await page.goto(url, { waitUntil: "load", timeout: 30_000 });
        // the portal's own mark that it knows the screen: the rail's data-rail, the bar's data-placed
        await expect(
          page.locator(
            size.touch
              ? 'nav[aria-label="Portal"] ul[data-placed]'
              : 'nav[aria-label="Portal"][data-rail]'
          )
        ).toHaveCount(1, { timeout: 20_000 });
        await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
        await page.evaluate(() =>
          Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 3000))])
        );
        // shifts are watched for a moment more once the page is quiet: nothing is pressed meanwhile
        await page.waitForTimeout(1500);
        const shift = await page.evaluate(() => {
          const w = window as unknown as { __shift: number; __shifts: string[] };
          return { total: w.__shift, each: w.__shifts };
        });
        const after = await read(page);
        const exposed = await page
          .getByRole("navigation", { name: "Portal" })
          .getByRole("button")
          .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
        const navs = await page.getByRole("navigation", { name: "Portal" }).count();
        const headsSettled = await exposedHeads(page);
        await quiet(page);
        await page.screenshot({ path: `${DIR}/${name}-2-settled.png` });
        await page.close();

        console.log(
          `[first-paint] ${name}\n` +
            `  shift ${shift.total.toFixed(4)}${shift.each.map((s) => `\n    ${s}`).join("")}\n` +
            `  menu first   ${JSON.stringify(before.nav)}\n` +
            `  menu settled ${JSON.stringify(after.nav)}\n` +
            `  pager first ${before.pager}, settled ${after.pager}\n` +
            `  panels first   ${JSON.stringify(before.panels)}\n` +
            `  panels settled ${JSON.stringify(after.panels)}\n` +
            `  menu box first ${JSON.stringify(before.box)}, settled ${JSON.stringify(after.box)}\n` +
            `  lens first ${JSON.stringify(before.lens)}, settled ${JSON.stringify(after.lens)}\n` +
            `  heading first ${JSON.stringify(before.heading)}, settled ${JSON.stringify(after.heading)}\n` +
            `  exposed headings first ${JSON.stringify(headsFirst)}, settled ${JSON.stringify(headsSettled)}\n` +
            `  exposed ${JSON.stringify(exposed)} (${navs} Portal navigation)\n` +
            `  html ${JSON.stringify(html)} (bytes; extra = panels drawn for the other width)`
        );

        expect.soft(shift.total, `${name}: layout shift`).toBeLessThanOrEqual(MAX_SHIFT);
        // the menu and its lens are where they settle before any script runs: the bar places its
        // pictures and its lens in shares of its width (StudentNav.tsx), the rail its lens by its row
        expect.soft(before.nav, `${name}: menu at first paint`).toEqual(after.nav);
        expect.soft(before.lens, `${name}: lens at first paint`).toEqual(after.lens);
        if (tab !== "progress")
          expect.soft(before.pager, `${name}: pager at first paint`).toBe(after.pager);
        if (tab !== "progress")
          expect.soft(before.panels, `${name}: panels at first paint`).toEqual(after.panels);
        expect.soft(navs, `${name}: Portal navigations`).toBe(1);
        expect.soft(before.heading, `${name}: heading at first paint`).toEqual(after.heading);
        if (tab === "account") {
          // one heading for a screen reader and the Tab key, whichever width drew it
          for (const [when, heads] of [
            ["first paint", headsFirst],
            ["settled", headsSettled],
          ] as const) {
            expect.soft(heads.h1, `${name}: headings exposed at ${when}`).toHaveLength(1);
            expect
              .soft(heads.back, `${name}: ways back exposed at ${when}`)
              .toBe(size.touch ? 0 : 1);
          }
        }
        expect.soft(exposed, `${name}: buttons exposed in the menu`).toEqual(after.nav);
        if (size.touch) {
          // of these, only Rewards always has pages behind a pager on a phone. Progress has them only
          // once the student has history, and other specs in the same run (the placement exam) give
          // this student history, so Progress is left out here, as it is from the first-paint checks
          if (tab !== "progress")
            expect.soft(after.pager, `${name}: phone pager`).toBe(tab === "rewards");
          const box = before.box;
          expect
            .soft(
              box && box.y + box.height > size.viewport.height - 120,
              `${name}: bar at the bottom`
            )
            .toBe(true);
        } else {
          expect.soft(after.pager, `${name}: no pager on a laptop`).toBe(false);
          const box = before.box;
          expect
            .soft(
              box && box.x < 100 && box.width < 100 && box.height > 600,
              `${name}: rail at first paint`
            )
            .toBe(true);
          expect.soft(exposed.at(-1) ?? "", `${name}: profile last`).toMatch(/, account$/);
        }
      }
      await context.close();
    });
  }
}
