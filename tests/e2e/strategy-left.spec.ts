import { expect, test, type Browser, type Page } from "@playwright/test";

// A strategy quiz left halfway on the phone goes on on the laptop, with its answer given and on the question it was
// left on; finished there, it starts anew on the phone. The account is an invented seed student (scripts/seed-dev.mjs).
const STUDENT = "dev_seed_student_stuck";
const QUIZ = "/learn/strategy/m-linear-functions";

const device = async (browser: Browser, width: number, height: number, touch: boolean) => {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
  });
  await page.route("**/*", (route) =>
    route.continue({ headers: { ...route.request().headers(), "x-dev-as": STUDENT } })
  );
  return page;
};
const button = (page: Page, name: RegExp) => page.getByRole("button", { name });
/** Opens the page and the quiz. In a tab that had it open, a reload goes straight back into it, over Start. */
const start = async (page: Page) => {
  await page.goto(QUIZ);
  await expect(async () => {
    if (!(await over(page).isVisible()))
      await button(page, /^(Start|Keep going)$/).click({ timeout: 1000 });
    await expect(page.getByRole("radio").first()).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 30_000 });
};
const answer = async (page: Page) => {
  await page.getByRole("radio").first().click();
  await button(page, /^Submit$/).click();
  await expect(button(page, /^(Next|Finish)$/).first()).toBeEnabled();
};
const on = (page: Page) => button(page, /^(Next|Finish)$/).first();
const over = (page: Page) => button(page, /^Exit$/);
const asked = async (page: Page) =>
  (await over(page).isVisible()) ? page.getByRole("radio").first().innerText() : "over";
/** To the next question. A press right after another, where the button has just changed, is a double tap to the portal
 *  and is dropped (secondTap.ts), so it is pressed until the question changes. */
const goOn = async (page: Page) => {
  const said = await asked(page);
  await expect(async () => {
    if ((await asked(page)) === said) await on(page).click({ timeout: 1000 });
    await expect.poll(() => asked(page), { timeout: 1500 }).not.toBe(said);
  }).toPass({ timeout: 20_000 });
};
/** Answers whatever is left, to the end. */
const finish = async (page: Page) => {
  for (let i = 0; i < 6 && (await over(page).isVisible()); i++) {
    if (await button(page, /^Submit$/).isVisible()) await answer(page);
    await goOn(page);
  }
};

for (const [name, width, height] of [
  ["phone", 390, 844],
  ["iPad", 820, 1180],
] as const)
  test(`a strategy quiz goes on from the ${name} to the laptop, and a finished one starts anew`, async ({
    browser,
  }) => {
    test.slow();
    const phone = await device(browser, width, height, true);
    const laptop = await device(browser, 1440, 900, false);
    // a run that stopped halfway may have left one: it is finished first
    await start(phone);
    if (!(await button(phone, /^Submit$/).isVisible())) await finish(phone);
    await start(phone);

    const kept = phone.waitForResponse((r) => r.request().method() === "POST" && r.ok());
    await answer(phone);
    await kept;
    const second = phone.waitForResponse((r) => r.request().method() === "POST" && r.ok());
    await goOn(phone);
    await second;
    const question = await phone.getByRole("radio").first().innerText();

    await start(laptop);
    await expect(laptop.getByRole("radio").first()).toHaveText(
      question.replace(/\s+/g, " ").trim(),
      { useInnerText: true }
    );
    await expect(button(laptop, /Go to question 1/)).toBeEnabled();
    await finish(laptop);

    await start(phone);
    await expect(button(phone, /^Submit$/)).toBeVisible();
    await expect(button(phone, /Go to question 2/)).toBeDisabled();
    await phone.close();
    await laptop.close();
  });
