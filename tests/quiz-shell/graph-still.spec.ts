import { expect, test } from "@playwright/test";

// Two graphs were drawn small, then again at the width they had: the choices under them moved down a moment
// after they could be pressed.
for (const [name, width, height] of [
  ["phone", 390, 844],
  ["ipad", 820, 1180],
  ["laptop", 1440, 900],
] as const)
  test(`the graphs are painted once, at their size (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    // the graphs' box at every frame from the first one they are in
    await page.addInitScript(() => {
      const seen: string[] = [];
      (globalThis as { __seen?: string[] }).__seen = seen;
      const look = () => {
        const graphs = [...document.querySelectorAll("[data-quiz-shell] figure svg")];
        if (graphs.length) {
          const now = graphs.map((g) => g.getAttribute("viewBox")).join(" | ");
          if (seen.at(-1) !== now) seen.push(now);
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto("/?set=instant&q=two-graphs&world=0");
    await expect(page.locator("[data-quiz-shell] figure svg")).toHaveCount(2);
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    );
    const seen = await page.evaluate(() => (globalThis as { __seen?: string[] }).__seen);
    expect(seen).toHaveLength(1);
  });
