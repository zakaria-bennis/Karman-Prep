// The website's light and dark switch (ShellBehaviour.tsx, SitePage.tsx, sunMoonSwitch.module.css) and the valley
// behind it (SiteValley), in a real browser. The knob sets off at the press and the page follows within a quarter of
// a second (founder, 2026-12-26: it "reacts like a normal button"; shared/skyTime.ts). Each case here is one of the
// corner cases a tester listed that day: quick presses, a saved choice against the device's, blocked storage, reduced
// motion, the keyboard, and a background that is never left black.
// CI's browser has no graphics card, so the valley here is its photograph; the live picture's own cases (the light
// turning back, a lost picture) are in src/lib/valley/engine.test.ts.
import { expect, test, type Page } from "@playwright/test";

const ks = (page: Page) => page.locator("#ks");
const theme = (page: Page) => page.locator("#ks > .theme");
const mode = (page: Page) => page.evaluate(() => document.getElementById("ks")!.dataset.mode);
const saved = (page: Page) => page.evaluate(() => localStorage.getItem("karman-site-theme"));
/** Waits until the page's own script is at work: it marks the page "ready" one frame after it starts. */
const open = async (page: Page, path = "/about") => {
  await page.goto(path);
  await expect(ks(page)).toHaveClass(/\bready\b/, { timeout: 40_000 });
};
/** Presses the switch and reads what it says in the same instant, before any timer could run. */
const pressNow = (page: Page) =>
  page.evaluate(() => {
    const it = document.querySelector<HTMLButtonElement>("#ks > .theme")!;
    it.click();
    return {
      mode: document.getElementById("ks")!.dataset.mode,
      checked: it.getAttribute("aria-checked"),
    };
  });
/** The page has followed the switch. Its wait is a quarter of a second (skyTime.ts, held to that in
 *  ShellBehaviour.test.tsx); a test computer with no graphics card is slow while the whole page fades, so this
 *  allows two seconds and no more. */
const follows = (page: Page, to: "dark" | "light") =>
  expect(ks(page)).toHaveAttribute("data-mode", to, { timeout: 2000 });
const photograph = (page: Page) =>
  page.locator("[data-backdrop]").evaluate((el) => getComputedStyle(el).backgroundImage);

test.describe("with motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" }, colorScheme: "light" });

  test("the switch answers at the press, the page follows at once, and it is over in under a second", async ({
    page,
  }) => {
    await open(page);
    expect(await mode(page)).toBe("light");
    expect((await pressNow(page)).checked).toBe("true");
    expect(await saved(page)).toBe("dark");
    await follows(page, "dark");
    /* the colors cross over together, then the page is itself again */
    await expect(ks(page)).not.toHaveClass(/\btheming\b/, { timeout: 3000 });
    const seconds = await theme(page).evaluate((el) =>
      Math.max(...getComputedStyle(el).transitionDuration.split(",").map(parseFloat))
    );
    expect(seconds).toBeGreaterThan(0.3);
    expect(seconds).toBeLessThan(1);
  });

  test("pressed twice quickly, the page ends where the last press says", async ({ page }) => {
    await open(page);
    await pressNow(page);
    expect((await pressNow(page)).checked).toBe("false");
    expect(await saved(page)).toBe("light");
    await page.waitForTimeout(1500);
    expect(await mode(page)).toBe("light");
    await expect(theme(page)).toHaveAttribute("aria-checked", "false");
  });

  test("pressed again while the page is fading, it turns back cleanly", async ({ page }) => {
    await open(page);
    await pressNow(page);
    await follows(page, "dark");
    expect((await pressNow(page)).checked).toBe("false");
    await follows(page, "light");
    await expect(ks(page)).not.toHaveClass(/\btheming\b/, { timeout: 3000 });
    expect(await saved(page)).toBe("light");
  });

  test("the painting held still: the page changes at the press and the switch does not ease", async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("karman-motion", "off"));
    await open(page);
    await expect(ks(page)).toHaveClass(/\bstill-motion\b/);
    expect(await pressNow(page)).toEqual({ mode: "dark", checked: "true" });
    await expect(theme(page)).toHaveCSS("transition-duration", "0s");
  });
});

test.describe("the choice", () => {
  test.use({ colorScheme: "light" });

  test("stays after a reload, on the next page, and when leaving in the middle of the press", async ({
    page,
  }) => {
    await open(page);
    await theme(page).click();
    await follows(page, "dark");
    await page.reload();
    await expect(ks(page)).toHaveAttribute("data-mode", "dark");
    await open(page, "/faq");
    expect(await mode(page)).toBe("dark");
    /* pressed, and gone to another page in the same breath */
    await page.evaluate(() => {
      document.querySelector<HTMLButtonElement>("#ks > .theme")!.click();
      location.assign(location.origin + "/about");
    });
    await page.waitForURL("**/about");
    await expect(ks(page)).toHaveAttribute("data-mode", "light");
  });

  test("wins over the device from the first paint, with its own photograph asked for at once", async ({
    page,
  }) => {
    /* the device is light, the visitor chose dark */
    await page.addInitScript(() => localStorage.setItem("karman-site-theme", "dark"));
    let atParse = "";
    page.on("console", (m) => {
      if (m.text().startsWith("mode-at-parse:")) atParse = m.text().slice(14);
    });
    await page.addInitScript(() =>
      document.addEventListener("DOMContentLoaded", () =>
        console.log("mode-at-parse:" + document.getElementById("ks")?.dataset.mode)
      )
    );
    await open(page);
    expect(atParse).toBe("dark");
    expect(await photograph(page)).toContain("still-dusk");
    await expect(theme(page)).toHaveAttribute("aria-checked", "true");
    /* the page's own preloads follow the device; the boot script adds the chosen mode's */
    expect(
      await page
        .locator('head link[rel="preload"][as="image"]:not([media])')
        .evaluateAll((links) => links.map((l) => l.getAttribute("href")))
    ).toEqual(["/valley/still-dusk.webp"]);
  });

  test("the page follows the device until the visitor picks, and keeps the pick after", async ({
    page,
  }) => {
    await open(page);
    expect(await mode(page)).toBe("light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(ks(page)).toHaveAttribute("data-mode", "dark");
    await expect(theme(page)).toHaveAttribute("aria-checked", "true");
    await page.emulateMedia({ colorScheme: "light" });
    await expect(ks(page)).toHaveAttribute("data-mode", "light");
    await theme(page).click();
    await follows(page, "dark");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForTimeout(300);
    expect(await mode(page)).toBe("dark");
  });

  test("where the browser keeps nothing, the page follows the device, the switch works and the pick holds", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("The operation is insecure.", "SecurityError");
        },
      })
    );
    await open(page);
    /* nothing saved can be read, so the page follows the device, which is light here */
    expect(await mode(page)).toBe("light");
    expect((await pressNow(page)).checked).toBe("true");
    await follows(page, "dark");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.emulateMedia({ colorScheme: "light" });
    await page.waitForTimeout(300);
    expect(await mode(page)).toBe("dark");
    await pressNow(page);
    await follows(page, "light");
    expect(errors).toEqual([]);
  });
});

test.describe("with motion reduced", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("the page changes at the press and the switch does not ease, in light and in dark", async ({
    page,
  }) => {
    await open(page);
    for (const press of [1, 2]) {
      const before = await mode(page);
      expect((await pressNow(page)).mode, `press ${press}`).not.toBe(before);
      await expect(theme(page)).toHaveCSS("transition-duration", "0s");
    }
  });
});

test("the keyboard works the switch, and what it says agrees with the page", async ({ page }) => {
  await open(page);
  if ((await mode(page)) === "dark") await theme(page).click();
  const it = page.getByRole("switch", { name: "Dark mode" });
  await expect(it).toHaveAttribute("aria-checked", "false");
  await it.focus();
  await page.keyboard.press("Space");
  await expect(it).toBeChecked();
  await expect(ks(page)).toHaveAttribute("data-mode", "dark");
  await page.keyboard.press("Enter");
  await expect(it).not.toBeChecked();
  await expect(ks(page)).toHaveAttribute("data-mode", "light");
});

test("the switch is glass: the page behind it shows through", async ({ page }) => {
  await open(page);
  const glass = await theme(page).evaluate((el) => {
    const track = el.querySelector("span")!;
    const style = getComputedStyle(track) as CSSStyleDeclaration & {
      webkitBackdropFilter?: string;
    };
    return style.backdropFilter || style.webkitBackdropFilter || "";
  });
  expect(glass).toContain("blur");
});

test.describe("the valley behind the page", () => {
  test.use({ colorScheme: "light" });

  test("its photograph fits the screen as it turns, and no empty canvas covers it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page);
    await expect(ks(page)).toHaveAttribute("data-valley", "ready", { timeout: 40_000 });
    expect(await photograph(page)).toContain("still-day-tall");
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(() => photograph(page)).toContain("still-day.webp");
    await theme(page).click();
    await expect.poll(() => photograph(page)).toContain("still-dusk.webp");
    /* this browser cannot draw the valley: its canvas stays clear, so the photograph is what is seen */
    const stage = page.locator("[data-backdrop]");
    await expect(stage).not.toHaveAttribute("data-painted", /.*/);
    await expect(stage.locator("canvas")).toHaveCSS("opacity", "0");
    /* and behind the photograph is a color of the same hour, never black */
    await expect(stage).toHaveCSS("background-color", "rgb(58, 36, 64)");
  });
});
