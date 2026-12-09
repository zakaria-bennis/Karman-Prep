// The tutor portal on a phone (tutor sweep, 2026-12-09), at 390 wide with touch, on the seeded
// tutor (scripts/seed-dev.mjs: dev_seed_tutor, a class and one Private student, "Mid Student"):
//   - no page scrolls sideways
//   - every field is 16px or more, so iPhone Safari never zooms the page when one is tapped
//   - every control in the page presses 44px tall: a small one grows its touch area with an
//     invisible ::after on touch screens (tutor.module.css), so this checks by pressing, not by
//     measuring the drawn box: a point 21px above and below its middle must land on it. A control
//     that fails is reported with what answered at each point, its ::after and any clipping
//     ancestor, so the cause can be read from the CI log.
// The tutor is signed in through /dev/as (the dev sign-in the suite's server allows), as
// themselves, not as an admin viewing, so the editing controls are on the page.
import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function signInAsTutor(page: Page) {
  await page.goto("/dev/as?who=dev_seed_tutor&to=/tutor");
  // the first build of the portal can take most of a minute under next dev
  await expect(page).toHaveURL(/\/tutor/, { timeout: 75_000 });
}

async function settle(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await expect(page.locator('[class*="skeleton"]')).toHaveCount(0, { timeout: 60_000 });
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
    const found = await page.evaluate((i) => {
      const el = document.querySelectorAll<HTMLElement>(
        "main :is(button, a[href], select, summary)"
      )[i];
      if (!el) return null;
      const r0 = el.getBoundingClientRect();
      if (r0.width === 0 || r0.height === 0 || r0.height >= 44) return null;
      if (el.closest("[aria-hidden='true']")) return null;
      el.scrollIntoView({ block: "center", inline: "nearest" });
      const r = el.getBoundingClientRect();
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

async function checkPage(page: Page, name: string) {
  await settle(page);
  expect(await sideways(page), `${name}: sideways scroll`).toBeLessThanOrEqual(1);
  expect(await smallFields(page), `${name}: fields under 16px`).toEqual([]);
  expect(await shortPresses(page), `${name}: controls pressing under 44px`).toEqual([]);
}

test.describe("tutor portal on a phone", () => {
  test.setTimeout(180_000);

  test("every page fits, every field is 16px, every control presses 44 tall", async ({ page }) => {
    await signInAsTutor(page);
    for (const view of ["today", "students", "schedule", "pay"]) {
      await page.goto(`/tutor?page=${view}`);
      await checkPage(page, view);
    }
    // Zoom, email and notes: the Zoom link field
    await page.goto("/tutor?page=account&linked=x");
    await checkPage(page, "account links");

    // a student's page: the plan's "Add a skill" menu, the plan tools, the homework
    await page.goto("/tutor?page=students");
    await settle(page);
    await page
      .getByRole("button", { name: /Mid Student/ })
      .first()
      .click();
    await expect(page).toHaveURL(/student=/);
    await checkPage(page, "student");

    // the Assign sheet: its search field
    await page.getByRole("button", { name: "Assign", exact: true }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await smallFields(page), "assign sheet: fields under 16px").toEqual([]);
  });
});
