// The tutor portal on a phone (tutor sweep, 2026-12-09), at 390 wide with touch, on the seeded
// tutor (scripts/seed-dev.mjs: dev_seed_tutor, a class and one Private student, "Mid Student"):
//   - no page scrolls sideways
//   - every field is 16px or more, so iPhone Safari never zooms the page when one is tapped
//   - every control in the page presses 44px tall: a small one grows its touch area with an
//     invisible ::after on touch screens (tutor.module.css), so this checks by pressing, not by
//     measuring the drawn box: a point 21px above and below its middle must land on it. A control
//     that fails is reported with what answered at each point, its ::after and any clipping
//     ancestor, so the cause can be read from the CI log. Each control is scrolled to the middle
//     at once first, through whatever really scrolls; one that cannot be is its own failure.
//   - on Today, how the page scrolls (the page or an element in it) is recorded, and content
//     taller than the screen must be reachable
// The tutor is signed in through /dev/as (the dev sign-in the suite's server allows), as
// themselves, not as an admin viewing, so the editing controls are on the page.
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function signInAsTutor(page: Page) {
  await page.goto("/dev/as?who=dev_seed_tutor&to=/tutor");
  // the first build of the portal can take most of a minute under next dev
  await expect(page).toHaveURL(/\/tutor/, { timeout: 75_000 });
}

/** The portal itself is on the page, not its loading frame, and hears a press. The welcome comes with it, in the
 *  same piece of the page, so from then on it is there or it is not due. */
async function settle(page: Page) {
  await page.waitForFunction(
    () => {
      const menu = document.querySelector('nav[aria-label="Tutor portal"] button');
      return (
        !!menu &&
        Object.keys(menu).some((key) => key.startsWith("__reactProps")) &&
        !document.querySelector('[class*="skeleton"], main [data-wait-fade]')
      );
    },
    undefined,
    { timeout: 75_000 }
  );
}

/** No sideways scroll. */
async function sideways(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

/** Fields under 16px, which iPhone Safari zooms into when tapped. */
async function smallFields(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("input, textarea, select")]
      .filter((el) => {
        const type = el.getAttribute("type");
        if (type && ["checkbox", "radio", "file", "hidden"].includes(type)) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && parseFloat(getComputedStyle(el).fontSize) < 16;
      })
      .map(
        (el) =>
          `${el.tagName} ${el.getAttribute("aria-label") ?? el.getAttribute("placeholder") ?? ""}`
      )
  );
}

/** Controls in the page whose press is under 44 tall: pressed 21px above and below the middle. */
async function shortPresses(page: Page) {
  const count = await page.locator("main :is(button, a[href], select, summary)").count();
  const short: string[] = [];
  for (let i = 0; i < count; i++) {
    const found = await page.evaluate(async (i) => {
      const el = document.querySelectorAll<HTMLElement>(
        "main :is(button, a[href], select, summary)"
      )[i];
      if (!el) return null;
      const r0 = el.getBoundingClientRect();
      if (r0.width === 0 || r0.height === 0 || r0.height >= 44) return null;
      if (el.closest("[aria-hidden='true']")) return null;
      // bring the control to the middle of the screen at once, through whatever really scrolls:
      // an ancestor that scrolls its own content, or the page (the first CI runs measured before
      // a scrollIntoView had moved anything, so the press points fell below the screen)
      let scroller: HTMLElement | null = null;
      for (let n = el.parentElement; n; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight) {
          scroller = n;
          break;
        }
      }
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      const toMiddle = () => {
        if (scroller) {
          const [own, box] = [el.getBoundingClientRect(), scroller.getBoundingClientRect()];
          scroller.scrollTo({
            top:
              scroller.scrollTop + own.top - box.top - scroller.clientHeight / 2 + own.height / 2,
            behavior: "instant",
          });
        }
        const mid = el.getBoundingClientRect();
        window.scrollTo({
          top: window.scrollY + mid.top - window.innerHeight / 2 + mid.height / 2,
          behavior: "instant",
        });
      };
      // the page can still grow under it: measured once it has stood still over two frames, and while a press
      // point is off the screen it is scrolled to again. One that never can be is reported below
      let r = r0;
      for (let round = 0; round < 20; round++) {
        toMiddle();
        let still = 0;
        for (let n = 0; n < 120 && still < 2; n++) {
          const was = el.getBoundingClientRect();
          await frame();
          r = el.getBoundingClientRect();
          still = was.top === r.top && was.height === r.height ? still + 1 : 0;
        }
        const middle = r.top + r.height / 2;
        if (still === 2 && middle - 21 >= 0 && middle + 21 < window.innerHeight) break;
      }
      if (r.top < 0 || r.bottom > window.innerHeight)
        return `${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" could not be scrolled into view: rect top ${Math.round(r.top)}, bottom ${Math.round(r.bottom)}, viewport ${window.innerHeight}, scrollY ${Math.round(window.scrollY)}, scroller ${scroller ? scroller.tagName : "the page"}`;
      const x = Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1);
      const y = r.top + r.height / 2;
      const lands = (py: number) => {
        const hit = document.elementFromPoint(x, py);
        return !!hit && (hit === el || el.contains(hit));
      };
      if (lands(y - 21) && lands(y + 21)) return null;
      // a failing control reports what answered instead, so the cause can be read from the log
      const box = (n: Element) => {
        const b = n.getBoundingClientRect();
        return `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}`;
      };
      const name = (n: Element) =>
        `${n.tagName.toLowerCase()}.${String(n.getAttribute("class") ?? "").replace(/\s+/g, ".")}`;
      const at = (py: number) => {
        const hit = document.elementFromPoint(x, py);
        return `(${Math.round(x)},${Math.round(py)}) -> ${hit ? `${name(hit)} [${box(hit)}]` : "nothing"}`;
      };
      const after = getComputedStyle(el, "::after");
      const clipping: string[] = [];
      for (let n = el.parentElement; n; n = n.parentElement) {
        const st = getComputedStyle(n);
        if (st.overflowX !== "visible" || st.overflowY !== "visible")
          clipping.push(`${name(n)} overflow ${st.overflowX}/${st.overflowY} [${box(n)}]`);
      }
      return [
        `${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" ${Math.round(r.height)}px`,
        `rect [${box(el)}], viewport ${window.innerWidth}x${window.innerHeight}, scrollY ${Math.round(window.scrollY)}`,
        `coarse ${window.matchMedia("(pointer: coarse)").matches}`,
        `::after content ${after.content}, position ${after.position}, top ${after.top}, bottom ${after.bottom}, pointer-events ${after.pointerEvents}`,
        `above ${at(y - 21)}`,
        `below ${at(y + 21)}`,
        `clipping ancestors: ${clipping.join(" | ") || "none"}`,
      ].join("\n      ");
    }, i);
    if (found) short.push(found);
  }
  return short;
}

/** How a page scrolls on this phone: the page itself, or an element inside it. Recorded on Today
 *  (its last control sat below the screen in the first CI runs), and a hard failure if content
 *  taller than the screen cannot be scrolled to. */
async function scrollReport(page: Page) {
  return page.evaluate(async () => {
    const root = document.scrollingElement as HTMLElement;
    const shell = document.querySelector<HTMLElement>(".kp-shell");
    const style = (n: Element | null) => {
      if (!n) return "missing";
      const st = getComputedStyle(n);
      return `overflow-y ${st.overflowY}, position ${st.position}`;
    };
    const last = [...document.querySelectorAll<HTMLElement>("main :is(button, a[href])")].at(-1);
    const inner: HTMLElement[] = [];
    for (let n = last?.parentElement ?? null; n; n = n.parentElement) {
      const oy = getComputedStyle(n).overflowY;
      if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight) inner.push(n);
    }
    const scrollers = inner.map(
      (n) => `${n.tagName.toLowerCase()}.${n.className} ${n.scrollHeight}/${n.clientHeight}`
    );
    const before = window.scrollY;
    window.scrollTo({ top: root.scrollHeight, behavior: "instant" });
    // when an element inside the page is the real scroller, it is scrolled to its end as well
    for (const n of inner) n.scrollTo({ top: n.scrollHeight, behavior: "instant" });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const after = window.scrollY;
    const report = {
      scrollingElement: root.tagName,
      scrollHeight: root.scrollHeight,
      clientHeight: root.clientHeight,
      innerHeight: window.innerHeight,
      scrollYBefore: Math.round(before),
      scrollYAfterScrollToBottom: Math.round(after),
      html: style(document.documentElement),
      body: style(document.body),
      shell: style(shell),
      innerScrollers: scrollers.join(" | ") || "none",
      lastControlBottomAfter: last ? Math.round(last.getBoundingClientRect().bottom) : null,
    };
    window.scrollTo({ top: 0, behavior: "instant" });
    for (const n of inner) n.scrollTo({ top: 0, behavior: "instant" });
    return report;
  });
}

/** One page's problems, each prefixed with the page's name, so one run lists every page's. A
 *  control that cannot be scrolled onto the screen fails at once, as its own fault. */
async function checkPage(page: Page, name: string, problems: string[]) {
  await settle(page);
  const wide = await sideways(page);
  if (wide > 1) problems.push(`${name}: scrolls sideways by ${wide}px`);
  for (const f of await smallFields(page)) problems.push(`${name}: field under 16px: ${f}`);
  const presses = await shortPresses(page);
  const unreachable = presses.filter((p) => p.includes("could not be scrolled into view"));
  expect(unreachable, `${name}: controls that cannot be scrolled onto the screen`).toEqual([]);
  for (const p of presses) problems.push(`${name}: presses under 44px: ${p}`);
}

test.describe("tutor portal on a phone", () => {
  test.setTimeout(180_000);

  test("every page fits, every field is 16px, every control presses 44 tall", async ({ page }) => {
    const problems: string[] = [];
    await signInAsTutor(page);
    // the first visit opens the welcome over the page: it fits a phone too, and one answer closes
    // it for good (tutor_settings.tour_offered_at), so the pages after this open without it
    await settle(page);
    const welcome = page.getByRole("dialog", { name: /Welcome to Karman/ });
    if (await welcome.isVisible()) {
      await checkPage(page, "welcome", problems);
      const saved = page.waitForResponse((r) => r.request().method() === "POST", {
        timeout: 30_000,
      });
      await page.getByRole("button", { name: "I'll look around myself" }).click();
      await saved;
      await expect(welcome).toBeHidden();
    }
    for (const view of ["today", "students", "schedule", "pay"]) {
      await page.goto(`/tutor?page=${view}`);
      if (view === "today") {
        await settle(page);
        // content taller than the screen must be reachable: the page (or an element) scrolls to it
        const scroll = await scrollReport(page);
        const said = JSON.stringify(scroll);
        if (scroll.scrollHeight > scroll.innerHeight && scroll.innerScrollers === "none")
          expect(
            scroll.scrollYAfterScrollToBottom,
            `today: the page scrolls (${said})`
          ).toBeGreaterThan(0);
        if (scroll.lastControlBottomAfter !== null)
          expect(
            scroll.lastControlBottomAfter,
            `today: the last control can be scrolled onto the screen (${said})`
          ).toBeLessThanOrEqual(scroll.innerHeight);
      }
      await checkPage(page, view, problems);
    }
    // Zoom, email and notes: the Zoom link field
    await page.goto("/tutor?page=account&linked=x");
    await checkPage(page, "account links", problems);

    // a student's page: the plan's "Add a skill" menu, the plan tools, the homework
    await page.goto("/tutor?page=students");
    await settle(page);
    await page
      .getByRole("button", { name: /Mid Student/ })
      .first()
      .click();
    await expect(page).toHaveURL(/student=/);
    await checkPage(page, "student", problems);

    // the Assign screen, opened on this student: its search field and every control
    await page.getByRole("button", { name: "Assign", exact: true }).first().click();
    await expect(page.getByPlaceholder("Find any skill")).toBeVisible({ timeout: 30_000 });
    await checkPage(page, "assign", problems);

    // every page's problems at once, so one run finds everything
    expect(problems, "tutor portal on a phone").toEqual([]);
  });
});
