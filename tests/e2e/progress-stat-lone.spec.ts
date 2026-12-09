import { expect, test, type Page } from "@playwright/test";

// PR 577 (sweep W20): for a signed-in student, a Progress number with nothing real behind it yet
// (Questions answered, Pacing) is its trend alone across the page, with no pager. Time keeps its pane
// and pager, as the unchanged control. Pictures at a phone's width and a laptop's, night and day, go
// to portal-screens/ (the E2E workflow's `portal-screens` artifact) to be looked at full size. The
// account is the invented seed student (scripts/seed-dev.mjs); these pages show numbers and dates, no
// question text. Every picture is saved before anything is checked, and the checks are soft, so one
// failure never costs the other pictures.

test.describe.configure({ retries: 0 });

const SIZES: [string, number, number][] = [
  ["phone", 390, 844],
  ["desktop", 1440, 900],
];
const STATS: [string, string, boolean][] = [
  ["questions", "Questions answered", true],
  ["pacing", "Pacing", true],
  ["time", "Time invested", false],
];

async function asSeedStudent(page: Page) {
  // the development header, sent to this server only (as calculator-smoke.spec.ts does)
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({
      headers: { ...route.request().headers(), "x-dev-as": "dev_seed_student_mid" },
    })
  );
  // whatever opens over the portal first is answered the way a student would
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
  await page.addLocatorHandler(
    page.getByRole("dialog", { name: "Today's challenge question" }),
    (d) => d.getByRole("button", { name: "Later" }).click()
  );
  // reads only: nothing this test does is saved
  await page.route("**/*", (r) =>
    ["GET", "HEAD"].includes(r.request().method()) ||
    r.request().headers()["next-action"] === undefined
      ? r.fallback()
      : r.abort()
  );
}

test("Progress numbers with nothing real behind them: the trend alone, night and day", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await asSeedStudent(page);
  for (const look of ["dark", "light"] as const)
    for (const [size, w, h] of SIZES)
      for (const [slug, name, alone] of STATS) {
        const at = `${name}, ${look}, ${size}`;
        await page.setViewportSize({ width: w, height: h });
        await page.goto(`/dashboard/student?page=progress&night=${look === "dark" ? 1 : 0}`);
        await page.addStyleTag({ content: "nextjs-portal { visibility: hidden !important; }" });
        const open = page.getByRole("button", { name: new RegExp(`^${name}`) }).first();
        await expect(open, at).toBeVisible({ timeout: 60_000 });
        await open.click();
        const trend = page.getByRole("region", { name, exact: true }).first();
        await expect(trend, at).toBeVisible({ timeout: 15_000 });
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(1200);
        await page.screenshot({
          path: `portal-screens/progress-stat-${slug}-${look}-${size}.png`,
          fullPage: true,
        });

        const sideways = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect.soft(sideways, `${at}: no sideways scroll`).toBeLessThanOrEqual(0);
        const pager = page.getByRole("group", { name: "Page" });
        if (alone) {
          await expect.soft(pager, `${at}: no pager`).toHaveCount(0);
          const share = await trend.evaluate((el) => {
            const column = el.closest("[data-single]") as HTMLElement;
            const pad = getComputedStyle(column);
            const inner =
              column.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight);
            return el.getBoundingClientRect().width / inner;
          });
          expect.soft(share, `${at}: the trend spans the column`).toBeGreaterThanOrEqual(0.9);
        } else if (size === "phone") {
          await expect.soft(pager, `${at}: the control keeps its pager`).toHaveCount(1);
        }
      }
});
