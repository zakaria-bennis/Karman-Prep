import { expect, test, type Page } from "@playwright/test";

// The keyboard keeps its place: nothing it stood on may vanish, because Enter on the bare page means Next.

const counter = (page: Page, n: number) =>
  page.getByRole("button", { name: `Question ${n} of 6`, exact: true });

test("the largest text leaves the keyboard on its button, and Enter skips nothing", async ({
  page,
}) => {
  await page.goto("/?set=end&length=6&world=0");
  await page.getByRole("button", { name: "More" }).click();
  const larger = page.getByRole("button", { name: "Larger text" });
  await larger.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Enter");
  await expect(page.getByText("200%")).toBeVisible();
  await expect(larger).toBeFocused();
  await expect(counter(page, 1)).toBeVisible();
});

test("Back to the first question leaves the keyboard on Back", async ({ page }) => {
  await page.goto("/?set=end&length=6&world=0");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(counter(page, 2)).toBeVisible();
  const back = page.getByRole("button", { name: "Back", exact: true });
  await back.focus();
  await page.keyboard.press("Enter");
  await expect(counter(page, 1)).toBeVisible();
  await expect(back).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(counter(page, 1)).toBeVisible();
});

test("a screen reader hears which question came", async ({ page }) => {
  await page.goto("/?set=end&length=6&world=0");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator("[aria-live=polite]", { hasText: "Question 2 of 6" })).toHaveCount(1);
});

for (const window of ["the list of questions", "the shortcuts"])
  test(`Tab stays inside ${window}`, async ({ page }) => {
    await page.goto("/?set=end&length=6&world=0");
    await counter(page, 1).waitFor();
    if (window === "the shortcuts") await page.keyboard.press("?");
    else await counter(page, 1).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    for (const key of [...Array(12).fill("Tab"), ...Array(12).fill("Shift+Tab")]) {
      await page.keyboard.press(key);
      expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    }
  });

test("the More menu closes when Tab leaves it", async ({ page }) => {
  await page.goto("/?set=end&length=6&world=0");
  await page.getByRole("button", { name: "More" }).click();
  const menu = page.getByRole("dialog", { name: "More" });
  await expect(menu).toBeVisible();
  for (let i = 0; i < 8; i++) await page.keyboard.press("Tab");
  await expect(menu).toBeHidden();
});

test("X crosses an answer out and brings it back, and Up and Down go between the answers", async ({
  page,
}) => {
  await page.goto("/?set=instant&q=math&world=0");
  const first = page.getByRole("radio").first();
  await first.focus();
  await page.keyboard.press("x");
  await expect(first).toHaveAttribute("aria-disabled", "true");
  await expect(first).toBeFocused();
  // crossed out it is not picked
  await page.keyboard.press("Enter");
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.keyboard.press("x");
  await expect(first).not.toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio").nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("radio").nth(3)).toBeFocused();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
});

test("an answer in typeset math is read whole", async ({ page }) => {
  await page.goto("/?set=instant&q=math&world=0");
  const names = await page
    .getByRole("radio")
    .evaluateAll((all) => all.map((r) => r.getAttribute("aria-label") ?? r.textContent ?? ""));
  for (const [i, name] of names.entries()) {
    expect(name.startsWith("ABCD"[i])).toBe(true);
    expect(name.length).toBeGreaterThan(1);
    expect(name).not.toMatch(/[\\$]/);
  }
});

test("a wrong typed answer looks wrong while the cursor is still in its box", async ({ page }) => {
  await page.goto("/?set=instant&q=numeric&world=0");
  const box = page.getByRole("textbox").first();
  await box.fill("98765");
  const frame = page.locator("div", { has: page.locator("> div > input, > label") }).last();
  const edge = () => frame.evaluate((el) => getComputedStyle(el).borderColor);
  const typing = await edge();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Explanation").first()).toBeVisible();
  await expect.poll(edge).not.toBe(typing);
  const [red, green] = (await edge()).match(/[\d.]+/g)!.map(Number);
  expect(red).toBeGreaterThan(green);
});

const checkedB = (page: Page) => page.getByRole("radio", { checked: true });

for (const how of ["its letter", "the mouse"])
  test(`Enter submits an answer picked with ${how}, and a tool used before is left alone`, async ({
    page,
  }) => {
    await page.goto("/?set=instant&q=math&world=0");
    const bookmark = page.getByRole("button", { name: /bookmark/i }).first();
    await bookmark.click();
    await expect(bookmark).toHaveAttribute("aria-pressed", "true");
    if (how === "its letter") await page.keyboard.press("b");
    else await page.getByRole("radio").nth(1).click();
    await expect(checkedB(page)).toHaveCount(1);
    await page.keyboard.press("Enter");
    await expect(page.getByText("Explanation").first()).toBeVisible();
    await expect(bookmark).toHaveAttribute("aria-pressed", "true");
  });

test("the shortcuts, opened from More, give the keyboard back to More", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "a touch screen's More leaves the shortcuts out");
  await page.goto("/?set=end&length=6&world=0");
  const more = page.getByRole("button", { name: "More", exact: true });
  await more.click();
  await page.getByRole("button", { name: "Keyboard shortcuts" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
});

test("Report a problem closes when Tab leaves it", async ({ page }) => {
  await page.goto("/?set=instant&q=rw&world=0");
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page.getByRole("button", { name: "Report a problem" }).click();
  const menu = page.getByRole("dialog", { name: "More" });
  const back = menu.getByRole("button", { name: "Back" });
  await expect(back).toBeVisible();
  await back.focus();
  await page.keyboard.press("Tab");
  await expect(menu).toBeHidden();
});

test("the keyboard goes along to Check your work, and Enter hands nothing in there", async ({
  page,
}) => {
  await page.goto("/?set=end&length=2&world=0");
  await page.getByRole("button", { name: "Next", exact: true }).focus();
  await page.keyboard.press("Enter");
  const review = page.getByRole("button", { name: "Review", exact: true });
  const title = page.getByRole("heading", { name: "Check your work" });
  // a press too soon after Next is not taken (next-twice.spec.ts)
  await expect(async () => {
    await review.focus({ timeout: 500 });
    await page.keyboard.press("Enter");
    await expect(title).toBeFocused({ timeout: 500 });
  }).toPass();
  await page.keyboard.press("Enter");
  await expect(title).toBeVisible();
});
