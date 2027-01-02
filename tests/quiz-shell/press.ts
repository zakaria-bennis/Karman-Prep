import { expect, type Locator } from "@playwright/test";

/** Presses a button until what it opens is there, and never again after that. A press in the first moment of a
 *  question, or right behind another one, is taken for a double one and does nothing (PrimaryAction.tsx). */
export const pressUntil = (button: Locator, opens: Locator) =>
  expect(async () => {
    if (!(await opens.isVisible())) await button.click({ timeout: 2_000 });
    await expect(opens).toBeVisible({ timeout: 1_000 });
  }).toPass();
