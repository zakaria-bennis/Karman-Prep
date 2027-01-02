import { expect, test, type Locator, type Page } from "@playwright/test";

// Every control on an activity's ending can be reached (founder, 2026-12-09: on a laptop at 100% the
// ending after a Daily 10 was taller than the window, it would not scroll, and "Review mistakes" was out
// of reach). The ending is one component for every activity (play/ActivityEnd.tsx in play/endParts'
// Frame), so one ending, reached by playing a Math Endless run to its end (three misses), stands for
// all of them. It is then looked at in six windows: four laptops, the last one short like a browser
// with its toolbars and a bookmarks bar, a phone and an iPad upright. The start page is checked at the
// same six sizes. The seeded questions are invented (scripts/dev/seed-practice-math.ts).
//
// The next step is one big button, at the foot of the screen on a phone and in the answers' pane on a
// computer (founder, 2026-12-23): at every size it is there before anything is scrolled.
//
// "Reached" means what a person can do: scroll with the wheel until the control is on screen, and
// the control is then what is under the pointer at its middle. Pictures go to end-screens/ (the
// `end-screens` artifact of the E2E workflow).
//
// The ending is measured with the style sheets in production's order (productionOrder below): under
// `next dev` they load in an order that hides the fault, so without that the test passed on the broken
// code.

// A fault here must show in seconds, never by running out the clock: one try, short waits, and
// the frame's own check first at each size.
test.describe.configure({ retries: 0 });
const QUICK = { timeout: 2000 };

const SIZES = [
  { width: 1440, height: 900, name: "laptop-1440x900" },
  { width: 1366, height: 768, name: "laptop-1366x768" },
  { width: 1280, height: 720, name: "laptop-1280x720" },
  { width: 1280, height: 640, name: "laptop-1280x640-toolbars" },
  { width: 820, height: 1180, name: "ipad-820x1180" },
  { width: 390, height: 844, name: "phone-390x844" },
] as const;

async function signIn(page: Page) {
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": "dev_seed_student_mid" },
    })
  );
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
}

/** The Library's way to a Math Endless run, up to its start page. */
async function toStartPage(page: Page) {
  await signIn(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/student?page=library&night=0");
  // each press waits at most 30 s (a cold dev server may still be building the next screen)
  const WAY = { timeout: 30_000 };
  await page.locator("[data-ready]").getByRole("button", { name: "Full library, Math" }).click(WAY);
  await page
    .getByRole("button", { name: /^Endless/ })
    .first()
    .click(WAY);
  const start = page.getByRole("button", { name: /^Start endless/ }).first();
  await expect(start).toBeVisible({ timeout: 60_000 });
  await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
  return start;
}

/** Scrolls with the wheel, as a person would, until `target` is fully on screen and is what the pointer
 *  would press at its middle. On screen but behind something (the phone's Next button stays at the foot,
 *  and a longer run puts more rows above it) is not there yet: the wheel goes on, toward the middle of the
 *  screen. False when the wheel moves nothing more. */
async function reach(page: Page, target: Locator): Promise<boolean> {
  const size = page.viewportSize()!;
  await page.mouse.move(size.width / 2, size.height / 2);
  for (let i = 0; i < 40; i++) {
    const box = await target.boundingBox(QUICK).catch(() => null);
    if (!box) return false;
    const middle = box.y + box.height / 2;
    const onScreen = box.y >= 0 && box.y + box.height <= size.height;
    if (onScreen) {
      const pressed = await target
        .evaluate(
          (el, at) => {
            const hit = document.elementFromPoint(at.x, at.y);
            return !!hit && (el === hit || el.contains(hit));
          },
          { x: box.x + box.width / 2, y: middle },
          QUICK
        )
        .catch(() => false);
      if (pressed) return true;
    }
    const before = box.y;
    const step = onScreen ? 80 : 240;
    await page.mouse.wheel(0, middle < size.height / 2 ? -step : step);
    await page.waitForTimeout(120);
    const after = (await target.boundingBox(QUICK).catch(() => null))?.y;
    // the wheel moved nothing: what is off screen, or covered, stays so
    if (after === before && i > 2) return false;
  }
  return false;
}

/** Every button and link on screen inside `scope`, and whether each can be reached. */
async function unreachable(page: Page, scope: Locator) {
  const controls = scope.locator("button:visible, a:visible");
  const n = await controls.count();
  const missed: string[] = [];
  for (let i = 0; i < n; i++) {
    const c = controls.nth(i);
    if (!(await reach(page, c))) {
      const label = await c.getAttribute("aria-label", QUICK).catch(() => null);
      const name = (label ?? (await c.innerText(QUICK).catch(() => ""))).trim();
      missed.push(name.replace(/\s+/g, " ").slice(0, 40) || `control ${i + 1}`);
    }
  }
  return { count: n, missed };
}

/** Puts the style sheets in production's order: the portal sheet that sets `.kp-shell { position:
 *  relative }` last, after the ending's own sheet. `next dev` happens to load it first, which hides the
 *  fault; a production build loads it after (the bug the founder met on the live site). Every sheet
 *  holding that rule is moved to the end of the page, so the rule outranks a single class set before
 *  it. Returns how many sheets were moved. The rule stands in `:where` since 2027-01-01, which gives it
 *  no weight at all: last or first, it can no longer win, and this keeps it so. */
async function productionOrder(page: Page): Promise<number> {
  return page.evaluate(() => {
    const holds = (rules: CSSRuleList): boolean =>
      Array.from(rules).some((r) =>
        r instanceof CSSStyleRule
          ? r.selectorText
              .split(",")
              .some((x) => [".kp-shell", ":where(.kp-shell)"].includes(x.trim())) &&
            r.style.position === "relative"
          : "cssRules" in r && holds((r as CSSGroupingRule).cssRules)
      );
    const nodes = Array.from(document.styleSheets).flatMap((sheet) => {
      try {
        return holds(sheet.cssRules) && sheet.ownerNode ? [sheet.ownerNode] : [];
      } catch {
        return [];
      }
    });
    for (const node of nodes) document.head.appendChild(node);
    return nodes.length;
  });
}

/** A step of the run (a press, a typed answer) gets a few seconds, not the test's three minutes. */
const STEP = { timeout: 15_000 };

/** Whether the page still answers: a page whose main thread is stuck takes no press at all, and
 *  Playwright then waits on the press (as on PR 596's branch, run 48435233635, attempt 1). */
async function answering(page: Page): Promise<string> {
  const probe = page
    .evaluate(() => document.readyState)
    .then(() => "the page still answers")
    .catch(() => "the page is gone");
  const stuck = new Promise<string>((done) =>
    setTimeout(() => done("the page stopped answering: its main thread is busy"), 3000)
  );
  return Promise.race([probe, stuck]);
}

/** A press that fails within a step's time, saying whether the page still answers. */
async function press(page: Page, target: Locator, what: string) {
  try {
    await target.click(STEP);
  } catch (e) {
    throw new Error(`${what} did not take the press; ${await answering(page)}`, { cause: e });
  }
}

/** Answers questions until the ending is on screen: the first choice, or 7 typed. Three misses end
 *  an endless run; a lucky streak just goes on a little longer. */
async function playToTheEnd(page: Page) {
  const ending = page.getByRole("region", { name: "Answers" });
  for (let q = 0; q < 40; q++) {
    if (await ending.isVisible()) return ending;
    const choices = page.getByRole("radiogroup", { name: "Answer choices" });
    // while one question slides out and the next slides in, both boxes are on the page:
    // the one to type in is the one that is not read-only
    const typed = page.locator("#quiz-numeric-answer:not([readonly])").last();
    await expect(choices.or(typed).or(ending).first()).toBeVisible({ timeout: 30_000 });
    if (await ending.isVisible()) return ending;
    if (await choices.isVisible())
      await press(page, choices.getByRole("radio").first(), `question ${q + 1}'s first answer`);
    else if (await typed.isVisible()) await typed.fill("7", STEP);
    // the ending came between two looks: look again
    else continue;
    await press(page, page.getByRole("button", { name: "Submit", exact: true }), "Submit");
    const next = page.getByRole("button", { name: /^(Next|Finish|Review)$/ });
    await expect(next.or(ending).first()).toBeVisible({ timeout: 30_000 });
    if (await ending.isVisible()) return ending;
    // a miss holds Next for three seconds while it fills (useMissHold); then it takes a press
    await expect(next, "Next is let go after a miss's hold").not.toHaveAttribute(
      "aria-disabled",
      "true",
      { timeout: 10_000 }
    );
    await press(page, next, `Next after question ${q + 1}`);
    // the answered question leaves before the next one, or the ending, is looked for
    await expect(next).toBeHidden({ timeout: 30_000 });
  }
  throw new Error("no ending after 40 questions");
}

test("an ending's every control can be reached, on four laptops, an iPad and a phone", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const start = await toStartPage(page);
  // the start page first, at every size
  const startMissed: string[] = [];
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.waitForTimeout(300);
    if (!(await reach(page, start))) startMissed.push(size.name);
    await page.screenshot({ path: `end-screens/start-${size.name}.png` });
  }
  expect(startMissed, "the start button can be reached").toEqual([]);

  await page.setViewportSize({ width: 1440, height: 900 });
  await press(page, start, "Start endless");
  const ending = await playToTheEnd(page);
  const frame = page.locator("[data-activity]").first();
  await expect(frame).toBeVisible();
  // the ending settles (its character arrives, the coins count up) before it is measured
  await expect(page.getByRole("button", { name: /Review/ }).first()).toBeVisible({
    timeout: 30_000,
  });
  await page.waitForTimeout(1500);
  // the order a production build loads the sheets in, which is where the ending stopped scrolling
  expect(
    await productionOrder(page),
    "the portal's .kp-shell sheet is found and moved"
  ).toBeGreaterThan(0);
  await page.waitForTimeout(300);

  const report: Record<string, string[]> = {};
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.waitForTimeout(400);
    // from the top, as the ending opens
    await page.mouse.move(size.width / 2, size.height / 2);
    await page.mouse.wheel(0, -5000);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `end-screens/ending-top-${size.name}.png` });
    // the ending is its own scrolling page over the quiz, whatever order the sheets came in: checked
    // first, so the fault fails the test at once, at the first size
    const position = await frame.evaluate(
      (el) => {
        const shell = el.closest(".kp-shell");
        return shell ? getComputedStyle(shell).position : "no shell";
      },
      undefined,
      QUICK
    );
    expect(position, `${size.name}: the ending's frame stays fixed`).toBe("fixed");
    const whole = page.locator(".kp-shell").filter({ has: page.locator("[data-activity]") });
    const go = await whole.getByRole("navigation", { name: "Next" }).boundingBox(QUICK);
    expect(go!.y, `${size.name}: the next step is on screen`).toBeGreaterThan(0);
    expect(go!.y + go!.height, `${size.name}: all of it`).toBeLessThanOrEqual(size.height);
    const { count, missed } = await unreachable(page, whole.first());
    expect(count, `${size.name}: the ending has its buttons`).toBeGreaterThan(1);
    // and the foot of the ending: nothing below it is cut off
    await page.mouse.wheel(0, 5000);
    await page.waitForTimeout(300);
    const foot = await ending.evaluate((el) => {
      const panes = el.closest("[data-activity]")!.querySelectorAll("[data-pane]");
      return Math.max(...Array.from(panes, (p) => p.getBoundingClientRect().bottom));
    });
    if (foot > size.height + 1) missed.push(`the foot of the ending (${Math.round(foot)} px)`);
    await page.screenshot({ path: `end-screens/ending-bottom-${size.name}.png` });
    if (missed.length) report[size.name] = missed;
  }
  expect(report, "every control on the ending can be reached at every size").toEqual({});
});
