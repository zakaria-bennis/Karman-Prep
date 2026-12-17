import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

// The portal fits the window at every Text size (Settings). The founder's challenge card ran off the
// foot of his laptop's window (2026-12-16): the pages are drawn larger by Text size, and the card was
// still sized from the window's own height. On /dev/shell's made-up student; pictures go to
// portal-screens/.

const OUT = "portal-screens";
mkdirSync(OUT, { recursive: true });

const SIZES = [
  { name: "laptop-1440x720", width: 1440, height: 720 },
  { name: "laptop-1280x600", width: 1280, height: 600 },
  { name: "phone-390x664", width: 390, height: 664 },
] as const;

for (const size of SIZES) {
  test(`the challenge card is whole at every text size, ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const textStep of [0, 1, 3]) {
      await page.goto("/about"); // any page of the site, to set the choices before the portal reads them
      await page.evaluate((step) => {
        localStorage.setItem("kp-settings", JSON.stringify({ textStep: step }));
        localStorage.removeItem("kp-challenge-day");
      }, textStep);
      await page.goto("/dev/shell?real=0&plan=practice&demo=0");
      const card = page.getByRole("dialog", { name: "Today's challenge question" });
      await expect(card).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1500); // it springs in
      await page.screenshot({ path: `${OUT}/challenge-${size.name}-text${textStep}.png` });
      const zoom = await card.evaluate((el) => getComputedStyle(el).getPropertyValue("--text-k"));
      expect(zoom.trim(), "the text size is on").toBe(["0.92", "1", "1.08", "1.16"][textStep]);
      const whole = await card.locator("[data-card]").boundingBox();
      expect(whole!.y, `text size ${textStep}, top`).toBeGreaterThanOrEqual(0);
      expect(whole!.y + whole!.height, `text size ${textStep}, foot`).toBeLessThanOrEqual(
        size.height
      );
      for (const name of ["Take it on", "Later"]) {
        const b = (await card.getByRole("button", { name }).boundingBox())!;
        expect(b.y + b.height, `${name}, text size ${textStep}`).toBeLessThanOrEqual(size.height);
      }
    }
  });
}
