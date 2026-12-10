import { test } from "@playwright/test";

// TEMP-DIAG (to be reverted): which question stem stops the quiz page
test.describe.configure({ retries: 0 });

for (const q of ["graph", "d5", "d2", "d3", "d4", "d1"]) {
  test(`stem ${q}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const page = await (await browser.newContext()).newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/dev/glass-tints?q=${q}`, { timeout: 90_000 });
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      const alive = await Promise.race([
        page
          .evaluate(() => {
            const t = document.body.innerText;
            return `${t.length} chars, ${document.querySelectorAll("[role=radio]").length} radios`;
          })
          .catch((e) => `error ${String(e).slice(0, 80)}`),
        new Promise<string>((r) => setTimeout(() => r("NOT ANSWERING"), 4000)),
      ]);
      console.log(`[diag] ${q} +${(i + 1) * 2}s: ${alive}`);
      if (alive === "NOT ANSWERING") break;
    }
  });
}
