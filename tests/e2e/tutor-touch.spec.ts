// The tutor portal on a phone (tutor sweep, 2026-12-09), at 390 wide with touch, on the seeded
// tutor (scripts/seed-dev.mjs: dev_seed_tutor, a class and one Private student, "Mid Student"):
//   - no page scrolls sideways
//   - every field is 16px or more, so iPhone Safari never zooms the page when one is tapped
//   - every control in the page presses 44px tall: a small one grows its touch area with an
//     invisible ::after on touch screens (tutor.module.css), so this checks by pressing, not by
//     measuring the drawn box: a point 21px above and below its middle must land on it
// The page's "(pointer: coarse)" rules are applied by the spec itself (asTouchScreen), because
// Chromium's touch emulation does not appear to switch that media feature (each run records what
// the browser reported, as a "touch" annotation).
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
      return lands(y - 21) && lands(y + 21)
        ? null
        : `${el.tagName} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}" ${Math.round(r.height)}px`;
    }, i);
    if (found) short.push(found);
  }
  return short;
}

/** Applies the page's own touch-screen rules. Chromium's touch emulation (isMobile, hasTouch) does
 *  does not appear to make "(pointer: coarse)" match (first CI run, 2026-12-09: a 36px button
 *  whose 44px press is a coarse-only ::after failed), so every rule inside a "(pointer: coarse)" block is copied
 *  out of its block, exactly as a phone would apply it. Returns whether the browser itself said
 *  coarse, for the report. */
async function asTouchScreen(page: Page) {
  return page.evaluate(() => {
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const rules: string[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let list: CSSRuleList;
      try {
        list = sheet.cssRules;
      } catch {
        continue;
      }
      for (const rule of Array.from(list))
        if (rule instanceof CSSMediaRule && /pointer:\s*coarse/.test(rule.conditionText))
          for (const inner of Array.from(rule.cssRules)) rules.push(inner.cssText);
    }
    let style = document.getElementById("e2e-touch") as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = "e2e-touch";
      document.head.append(style);
    }
    style.textContent = rules.join("\n");
    return { coarse, rules: rules.length };
  });
}

async function checkPage(page: Page, name: string) {
  await settle(page);
  const touch = await asTouchScreen(page);
  test.info().annotations.push({
    type: "touch",
    description: `${name}: browser coarse=${touch.coarse}, touch rules applied=${touch.rules}`,
  });
  expect(touch.rules, `${name}: the page has touch-screen rules`).toBeGreaterThan(0);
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
    await asTouchScreen(page);
    expect(await smallFields(page), "assign sheet: fields under 16px").toEqual([]);
  });
});
