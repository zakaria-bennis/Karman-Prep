import { test } from "@playwright/test";

// TEMP-DIAG (to be reverted): which question stem stops the quiz page when Next moves to it
test.describe.configure({ retries: 0 });

for (const q of ["d5", "d2", "d4", "d3", "d1"]) {
  test(`Next to stem ${q}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await (await browser.newContext()).newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/dev/glass-tints?q=${q}`, { timeout: 90_000 });
    await page.getByText("Question 1 of 2").first().waitFor({ timeout: 60_000 });
    await page
      .getByRole("radiogroup", { name: "Answer choices" })
      .getByRole("radio")
      .first()
      .click({ timeout: 15_000 });
    await page
      .getByRole("button", { name: /^Next$/ })
      .click({ timeout: 15_000 })
      .catch((e) => console.log(`[diag] ${q} Next: ${String(e).slice(0, 120)}`));
    for (let i = 0; i < 6; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const alive = await Promise.race([
        page
          .evaluate(() => document.body.innerText.match(/Question \d of 2/)?.[0] ?? "no counter")
          .catch((e) => `error ${String(e).slice(0, 80)}`),
        new Promise<string>((r) => setTimeout(() => r("NOT ANSWERING"), 4000)),
      ]);
      console.log(`[diag] ${q} after Next +${(i + 1) * 2}s: ${alive}`);
      if (alive === "NOT ANSWERING") break;
    }
  });
}
