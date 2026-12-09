// Pictures of the seeded student's home in the portal's dark (night) and light (day) looks, at a phone's
// width and a laptop's, saved to portal-screens/ and uploaded by the E2E workflow as the `portal-screens`
// artifact, so the resting background can be seen as a real browser draws it without a dev server on a
// laptop (PR 469). The account is the invented seed student; the home page shows no question text. The
// cookie note never shows on /admin or /dashboard (ReplayConsentBanner's app screens), so none is answered.
import { expect, test, type Page } from "@playwright/test";

const SIZES: [string, number, number][] = [
  ["phone", 390, 844],
  ["desktop", 1440, 900],
];

async function impersonate(page: Page, email: string) {
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(`/admin/people?q=${encodeURIComponent(email)}`);
  const row = page.getByRole("link", { name: new RegExp(email.replace(/[.]/g, "\\.")) });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page).toHaveURL(/\/admin\/people\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "See the app as them" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/admin"), { timeout: 75_000 });
}

test("student home at rest, night and day, phone and desktop", async ({ page }) => {
  test.setTimeout(240_000);
  await impersonate(page, "dev-seed-mid@karman.local");
  for (const look of ["dark", "light"] as const)
    for (const [name, w, h] of SIZES) {
      await page.setViewportSize({ width: w, height: h });
      // the portal's own look for pictures (Shell.tsx: ?night=0 light, ?night=1 dark; not kept)
      await page.goto(`/dashboard/student?night=${look === "dark" ? 1 : 0}`);
      await expect(page.locator("[data-backdrop]").first()).toBeAttached({ timeout: 60_000 });
      await expect(page.locator("html")).toHaveAttribute("data-kp-mode", look);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(1500);
      const poster = await page
        .locator("[data-backdrop] [class*=poster]")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundImage);
      expect(poster).toContain(look === "dark" ? "night-" : "light-");
      await page.screenshot({ path: `portal-screens/student-home-${look}-${name}.png` });
    }
});
