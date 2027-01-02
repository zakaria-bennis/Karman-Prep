import { expect, test, type Page } from "@playwright/test";
import { pressUntil } from "./press";

// A button pressed two or three times to be sure. Start: the quiz opens under the finger, and no extra press
// may pick an answer. Submit: no extra press may go past the grade before it was seen.

const SCREENS = [
  { name: "phone", width: 390, height: 844 },
  { name: "ipad", width: 820, height: 1180 },
  { name: "laptop", width: 1440, height: 900 },
];
const picked = (page: Page) => page.getByRole("radio", { checked: true });

for (const { name, width, height } of SCREENS) {
  test(`Start pressed three times picks no answer (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // where the first answer will stand
    await page.goto("/?set=instant&q=math&world=0");
    const box = (await page.getByRole("radio").first().boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.goto("/?set=instant&q=math&world=0&gate=1");
    await expect(page.getByRole("button", { name: "Start skill set" })).toBeVisible();
    await page.mouse.click(x, y);
    await expect(page.getByRole("radio")).toHaveCount(4);
    await page.mouse.click(x, y);
    await page.mouse.click(x, y);
    await expect(picked(page)).toHaveCount(0);
    // pressed for itself, elsewhere or later, an answer is picked as ever
    await page.getByRole("radio").nth(2).click();
    await expect(picked(page)).toHaveCount(1);
  });

  test(`Start pressed again just as a slow device shows the quiz picks no answer (${name})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?set=instant&q=math&world=0");
    const box = (await page.getByRole("radio").first().boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.goto("/?set=instant&q=math&world=0&gate=1");
    await page.getByRole("button", { name: "Start skill set" }).waitFor();
    // the quiz takes two seconds to draw after the press
    await page.evaluate(() => {
      document.querySelector("button")!.addEventListener("click", () => {
        const until = performance.now() + 2_000;
        while (performance.now() < until);
      });
    });
    await page.mouse.click(x, y);
    await page.getByRole("radio").first().waitFor();
    await page.mouse.click(x, y);
    await expect(picked(page)).toHaveCount(0);
  });

  test(`Submit pressed three times shows the grade (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?set=instant&length=6&world=0");
    const right = page.getByRole("radio");
    await expect(right).toHaveCount(4);
    const submit = page.getByRole("button", { name: "Submit", exact: true });
    await right.first().click();
    await submit.click({ clickCount: 3 });
    const next = page.getByRole("button", { name: "Next", exact: true });
    await expect(next).toBeVisible();
    await next.click();
    await expect(next).toBeHidden();
  });
}

test("Enter pressed three times shows the grade", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?set=instant&length=6&world=0");
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.keyboard.press("a");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Question 1 of 6/ })).toBeVisible();
});

test("a bookmarked question left blank does not look answered", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto("/?set=end&length=3&world=0");
  const next = page.getByRole("button", { name: "Next", exact: true });
  const at = (n: number) => page.getByRole("button", { name: new RegExp(`Question ${n} of 3`) });
  // the first answered and bookmarked, the second only bookmarked
  await expect(page.getByRole("radio")).toHaveCount(4);
  await page.keyboard.press("a");
  await page.keyboard.press("s");
  await pressUntil(next, at(2));
  await page.keyboard.press("s");
  await pressUntil(next, at(3));
  const check = page.getByRole("heading", { name: "Check your work" });
  await pressUntil(page.getByRole("button", { name: "Review", exact: true }), check);
  const fill = (name: string) =>
    page.getByRole("button", { name }).evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect(
    page.getByRole("button", { name: "Question 2, unanswered, bookmarked" })
  ).toBeVisible();
  const blank = await fill("Question 2, unanswered, bookmarked");
  expect(blank).toBe(await fill("Question 3, unanswered"));
  expect(blank).not.toBe(await fill("Question 1, answered, bookmarked"));
});
