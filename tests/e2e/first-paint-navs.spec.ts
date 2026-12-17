// The parent's, tutor's and admin's menus at first paint are already their settled menus, at a
// laptop's width and a phone's (2026-12-09). The server cannot know the screen, so each portal draws
// its menu in both forms and CSS shows one (src/components/portal-kit/navForms.ts); nothing should
// swap once the page's scripts run. The student's: first-paint.spec.ts, which this follows.
//
// For each portal's home, at 1440 x 900 (a mouse) and 390 x 844 (touch), signed in as its invented
// seed account through /dev/as:
//   1. first paint: the server's page alone (its scripts refused, so nothing hydrates);
//   2. settled: the page with its scripts, through the portal's own mark that it knows the screen
//      (the rail's data-rail, the bar's data-placed) and the network going quiet.
// Then, all saved and printed before anything is checked (soft checks):
//   - the shifts of the menu add up to 0.02 or less (the page's own are printed with what moved);
//   - the menu shows the same items, its lens is in the same place and its box is the same;
//   - one menu is exposed, every item it exposes is one that shows, and on a laptop the profile is
//     its last stop;
//   - the admin's Find button is as wide at first paint as settled (its ⌘K hint is in the page from
//     the start, shown by CSS beside the rail only).
// The school portal has no seeded account, so it is not covered here (navForms.test.ts checks that it
// draws its menu the same way).
//
// Pictures: portal-screens/first-paint/, uploaded with the portal pictures (e2e.yml). The seed
// accounts are invented; no question text shows on these homes.
import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ retries: 0 });
// the student's first-paint tests each take about 12 s on main (CI, 2026-12-09); 60 s is the most one
// here may take, and every wait inside has its own shorter limit, so a stuck page fails in seconds
// with its name
test.setTimeout(60_000);

const SIZES = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, touch: false },
  { name: "phone", viewport: { width: 390, height: 844 }, touch: true },
] as const;
const PORTALS = [
  { name: "parent", who: "dev_seed_parent", url: "/dashboard/parent", nav: "Parent portal" },
  { name: "tutor", who: "dev_seed_tutor", url: "/tutor", nav: "Tutor portal" },
  { name: "admin", who: "dev_seed_admin", url: "/admin", nav: "Admin" },
] as const;
const DIR = "portal-screens/first-paint";
const MAX_SHIFT = 0.02;

/** What a visitor can see of the menu, and the admin's Find button. */
async function read(page: Page, label: string) {
  // the menu's entrance (a short rise, shell.module.css "settle", 0.22 s) runs with or without
  // scripts: the menu is read once it is done, so the box is where it rests. Never waited on for
  // more than 3 s: an animation that never ends must not hold the suite
  await page.evaluate(
    (label) =>
      Promise.race([
        Promise.all(
          (document.querySelector(`nav[aria-label="${label}"]`)?.getAnimations() ?? []).map(
            (a) => a.finished
          )
        ).catch(() => undefined),
        new Promise((done) => setTimeout(done, 3000)),
      ]),
    label
  );
  return page.evaluate((label) => {
    const shows = (el: Element) =>
      el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
      el.getBoundingClientRect().width > 0 &&
      el.getBoundingClientRect().height > 0;
    const nav = document.querySelector(`nav[aria-label="${label}"]`);
    const r = nav?.getBoundingClientRect();
    const lens = [...(nav?.querySelectorAll(":scope > ul > li:not([data-item])") ?? [])].find(
      shows
    );
    const l = lens?.getBoundingClientRect();
    const find = document.querySelector('button[aria-label="Find anyone or anything"]');
    const name = (el: Element) =>
      el.getAttribute("aria-label") ?? el.textContent?.replace(/\s+/g, " ").trim() ?? "";
    return {
      nav: [...(nav?.querySelectorAll("a, button") ?? [])].filter(shows).map(name),
      // the lens in the menu's own box, and the box to the pixel: the menu's entrance (a short rise)
      // may still be under way at first paint, and moves the menu as a whole
      lens:
        l && r
          ? { x: Math.round(l.x - r.x), y: Math.round(l.y - r.y), width: Math.round(l.width) }
          : null,
      box: r
        ? {
            x: Math.round(r.x),
            y: Math.round(r.y),
            width: Math.round(r.width),
            height: Math.round(r.height),
          }
        : null,
      find: find ? Math.round(find.getBoundingClientRect().width) : null,
    };
  }, label);
}

for (const size of SIZES) {
  for (const portal of PORTALS) {
    test(`first paint is the settled menu: ${portal.name} at ${size.name}`, async ({ browser }) => {
      const context = await browser.newContext({
        viewport: size.viewport,
        isMobile: size.touch,
        hasTouch: size.touch,
      });
      const sign = await context.newPage();
      await sign.goto(`/dev/as?who=${portal.who}&to=${portal.url}`, { timeout: 30_000 });
      // a first build of a portal under next dev takes about 20 s on a CI runner
      await expect(sign).toHaveURL(new RegExp(portal.url.replace(/\//g, "\\/")), {
        timeout: 30_000,
      });
      await sign.close();
      const name = `${portal.name}-${size.name}`;

      // 1. the server's page alone
      const first = await context.newPage();
      await first.route(/\/_next\/static\/.*\.js(\?.*)?$/, (route) => route.abort());
      await first.goto(portal.url, { waitUntil: "load", timeout: 30_000 });
      await first.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'), null, {
        timeout: 15_000,
      });
      await first.evaluate(() =>
        Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 3000))])
      );
      const before = await read(first, portal.nav);
      await first.screenshot({ path: `${DIR}/${name}-1-first.png` });
      await first.close();

      // 2. the page with its scripts, settled
      const page = await context.newPage();
      // shifts are summed for the menu (any moved node inside it) and for the whole page; only the
      // menu's are this spec's to check, the rest are printed
      await page.addInitScript(() => {
        const w = window as unknown as { __shift: number; __menu: number; __shifts: string[] };
        w.__shift = 0;
        w.__menu = 0;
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
            const nodes = (e.sources ?? []).map((s) => s.node as Element | null);
            if (nodes.some((el) => el && "closest" in el && el.closest("nav"))) w.__menu += e.value;
            const who = nodes
              .map((el) => {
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
      await page.goto(portal.url, { waitUntil: "load", timeout: 30_000 });
      const nav = `nav[aria-label="${portal.nav}"]`;
      await expect(
        page.locator(size.touch ? `${nav} ul[data-placed]` : `${nav}[data-rail]`)
      ).toHaveCount(1, { timeout: 20_000 });
      await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
      await page.evaluate(() =>
        Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 3000))])
      );
      await page.waitForTimeout(1500);
      const shift = await page.evaluate(() => {
        const w = window as unknown as { __shift: number; __menu: number; __shifts: string[] };
        return { total: w.__shift, menu: w.__menu, each: w.__shifts };
      });
      const after = await read(page, portal.nav);
      const menu = page.getByRole("navigation", { name: portal.nav });
      const navs = await page.getByRole("navigation", { name: portal.nav }).count();
      const exposed = await menu
        .locator("a, button")
        .evaluateAll((els) =>
          els
            .filter((el) => el.checkVisibility())
            .map(
              (el) =>
                el.getAttribute("aria-label") ?? el.textContent?.replace(/\s+/g, " ").trim() ?? ""
            )
        );
      const lastIsProfile = await menu.locator("a, button").evaluateAll(
        (els) =>
          els
            .filter((el) => el.checkVisibility())
            .at(-1)
            ?.hasAttribute("data-account") ?? false
      );
      await page.screenshot({ path: `${DIR}/${name}-2-settled.png` });
      await page.close();

      console.log(
        `[first-paint-navs] ${name}\n` +
          `  shift ${shift.total.toFixed(4)} (menu ${shift.menu.toFixed(4)})${shift.each.map((s) => `\n    ${s}`).join("")}\n` +
          `  menu first   ${JSON.stringify(before.nav)}\n` +
          `  menu settled ${JSON.stringify(after.nav)}\n` +
          `  lens first ${JSON.stringify(before.lens)}, settled ${JSON.stringify(after.lens)}\n` +
          `  menu box first ${JSON.stringify(before.box)}, settled ${JSON.stringify(after.box)}\n` +
          `  find first ${before.find}, settled ${after.find}\n` +
          `  exposed ${JSON.stringify(exposed)} (${navs} navigation)`
      );

      expect.soft(shift.menu, `${name}: menu's layout shift`).toBeLessThanOrEqual(MAX_SHIFT);
      expect.soft(before.nav, `${name}: menu at first paint`).toEqual(after.nav);
      expect.soft(before.lens, `${name}: lens at first paint`).toEqual(after.lens);
      expect.soft(before.box, `${name}: menu box at first paint`).toEqual(after.box);
      expect.soft(navs, `${name}: menus`).toBe(1);
      expect.soft(exposed, `${name}: items exposed in the menu`).toEqual(after.nav);
      if (!size.touch) expect.soft(lastIsProfile, `${name}: profile last`).toBe(true);
      if (portal.name === "admin")
        expect.soft(before.find, `${name}: Find button width at first paint`).toBe(after.find);
      await context.close();
    });
  }
}
