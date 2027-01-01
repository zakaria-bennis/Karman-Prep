import { devices, expect, test } from "@playwright/test";

// A phone on its side: the number keys once covered the question, the answer box and Submit, and had no way
// down, so a typed answer could not be sent (wave 1, 2027-01-01).
const { viewport: _, defaultBrowserType: __, ...phone } = devices["iPhone 13"];
test.use(phone);

for (const [width, height] of [
  [844, 390],
  [667, 375],
  [568, 320],
])
  test(`a typed answer on a ${width}x${height} screen: the box, the keys and Submit are all in sight`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/?set=instant&q=numeric&world=0");
    const box = page.locator("#quiz-numeric-answer, [data-answer-box] input").first();
    await box.tap();
    const keys = page.getByRole("group", { name: "Number keys" });
    await expect(keys).toBeVisible();
    for (const key of ["1", "2", "9", "fraction bar", "Delete"])
      await expect(keys.getByRole("button", { name: key, exact: true })).toBeInViewport({
        ratio: 1,
      });
    await keys.getByRole("button", { name: "7", exact: true }).tap();
    await expect(box).toHaveValue("7");
    await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeInViewport({
      ratio: 1,
    });
    // the box stands clear of the top bar and of the keys
    await expect
      .poll(async () => {
        const [b, k, bar] = [
          await box.boundingBox(),
          await keys.boundingBox(),
          await page.locator("[data-quiz-bar]").first().boundingBox(),
        ];
        return !!b && !!k && !!bar && b.y >= bar.y + bar.height - 1 && b.y + b.height <= k.y + 1;
      })
      .toBe(true);
  });
