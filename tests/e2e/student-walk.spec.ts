import { expect, test, type Locator, type Page } from "@playwright/test";

// The student portal as a Free student walks it, on a computer, an iPad, a phone and the smallest phone: each page
// opens, fits the window, and nothing that is pressed or read lies under the trial line or a button beside it.
// Every check here failed on the portal a blind tester walked on December 31, 2026. The account is the
// invented seed student who has answered nothing (scripts/seed-dev.mjs). A new database has not welcomed them yet: the
// welcome stands over the whole page until it is closed, so it is closed here as a student does, by its button.

const STUDENT = "dev_seed_student_fresh";
const SCREENS = [
  { name: "computer", width: 1440, height: 900, touch: false },
  { name: "iPad", width: 820, height: 1180, touch: true },
  { name: "phone", width: 390, height: 844, touch: true },
  { name: "smallest phone", width: 320, height: 640, touch: true },
] as const;

const bar = (page: Page) => page.getByRole("complementary").filter({ hasText: "free trial" });
async function open(page: Page, tab: string) {
  await page.goto(`/dashboard/student?page=${tab}`);
  const welcome = page.getByRole("dialog", { name: /^Welcome/ });
  // the trial line stands on every page, and waits for the welcome: one or the other is always there
  await expect(welcome.or(bar(page)).first()).toBeVisible();
  // it asks a student with no SAT date for theirs first: that is answered, and then the button does not come
  const close = welcome
    .getByRole("button", { name: "Let's go" })
    .or(welcome.getByRole("radio", { name: "Not sure yet" }));
  // pressed until it answers: a press before the page is awake is heard by nobody
  await expect(async () => {
    if (await welcome.isVisible()) await close.click({ timeout: 2000 });
    await expect(welcome).toBeHidden({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(bar(page)).toBeVisible();
}
const box = async (at: Locator) => (await at.boundingBox())!;
const apart = (
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number }
) =>
  a.x + a.width <= b.x + 0.5 ||
  b.x + b.width <= a.x + 0.5 ||
  a.y + a.height <= b.y + 0.5 ||
  b.y + b.height <= a.y + 0.5;

for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: screen.touch,
      isMobile: screen.touch,
    });

    test.beforeEach(async ({ page }) => {
      await page.route("**/*", (route) =>
        route.continue({ headers: { ...route.request().headers(), "x-dev-as": STUDENT } })
      );
      // the tour has been seen
      await page.addInitScript(() => localStorage.setItem("kp:tour-done", "1"));
    });

    test("the trial line stands in two lines at most, clear of the page's name", async ({
      page,
    }) => {
      await open(page, "progress");
      const line = await box(bar(page));
      expect(line.height).toBeLessThanOrEqual(56);
      const name = await box(page.getByRole("heading", { level: 1 }));
      expect(apart(line, name), "the page's name").toBe(true);
    });

    test("the card gallery's way back can be pressed", async ({ page }) => {
      await open(page, "rewards");
      await page.getByRole("button", { name: "Open gallery" }).click();
      const back = page.getByRole("button", { name: "Back to Rewards" });
      await expect(back).toBeVisible();
      expect(apart(await box(bar(page)), await box(back)), "the way back").toBe(true);
      // a press, not a forced one: Playwright refuses it while anything lies over the button
      await back.click();
      await expect(page.getByRole("button", { name: "Open gallery" })).toBeVisible();
    });

    for (const tab of ["homework", "library", "mistakes", "progress", "rewards", "account"])
      test(`${tab} opens with no sideways scroll and no error`, async ({ page }) => {
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await open(page, tab);
        await expect(page.getByRole("heading").first()).toBeVisible();
        const over = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(over, "sideways").toBeLessThanOrEqual(0);
        expect(errors.filter((e) => !/clerk/i.test(e))).toEqual([]);
      });
  });
}

// What a keyboard, a small laptop and a refresh need, on the portal's made-up student (/dev/shell).
const shell = (rest: string) => `/dev/shell?real=0&demo=0&${rest}`;
const noChallenge = (page: Page) =>
  page.addInitScript(() => {
    const day = (d: Date) =>
      [d.getFullYear(), d.getMonth() + 1, d.getDate()]
        .map((n) => `${n}`.padStart(2, "0"))
        .join("-");
    localStorage.setItem("kp-challenge-day", day(new Date()));
  });

test("the keyboard goes around inside the day's challenge, never behind it", async ({ page }) => {
  await page.goto(shell("plan=practice"));
  const card = page.getByRole("dialog", { name: "Today's challenge question" });
  await expect(card.getByRole("button", { name: "Take it on" })).toBeFocused();
  for (const key of ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    await expect(card.locator(":focus")).toHaveCount(1);
  }
});

test("on a small laptop the coins and the characters stand side by side", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await noChallenge(page);
  await page.goto(shell("plan=practice&page=rewards"));
  // they slide in one after the other, so they are looked at until they stand
  await expect(async () => {
    const coins = await box(page.getByRole("region", { name: "Coins", exact: true }));
    const crew = await box(page.getByRole("region", { name: "Characters", exact: true }));
    expect(Math.abs(coins.y - crew.y)).toBeLessThanOrEqual(1);
    expect(crew.x).toBeGreaterThanOrEqual(coins.x + coins.width);
  }).toPass({ timeout: 10_000 });
});

test("a folder open in Account is open again after a refresh, on a computer", async ({ page }) => {
  await noChallenge(page);
  await page.goto(shell("plan=practice&page=account"));
  const folder = page
    .getByRole("navigation", { name: "Settings" })
    .getByRole("button", { name: "Display" });
  await folder.click();
  await expect(folder).toHaveAttribute("aria-current", "true");
  await page.reload();
  await expect(folder).toHaveAttribute("aria-current", "true");
});

test("the keyboard has a place after the challenge is sent away, and the tab says the page", async ({
  page,
}) => {
  await page.goto(shell("plan=practice"));
  const card = page.getByRole("dialog", { name: "Today's challenge question" });
  await expect(card.getByRole("button", { name: "Take it on" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle(/^(Today|Homework|Library) \| Karman$/);
});

// they close only on a phone and an iPad: a computer shows every skill (folders/SkillShelves.tsx)
test("closed shelves of skills have their names on one line", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await noChallenge(page);
  await page.goto(shell("plan=practice&page=library&subject=math"));
  await page
    .getByRole("region", { name: "Domains", exact: true })
    .getByRole("button")
    .first()
    .click();
  const shelves = page.getByRole("region", { name: "Skills", exact: true });
  await expect(shelves).toBeVisible();
  await expect(shelves.locator("button[aria-expanded]").first()).toBeVisible();
  for (const open of await shelves.getByRole("button", { expanded: true }).all())
    await open.click();
  await expect(shelves.getByRole("button", { expanded: true })).toHaveCount(0);
  const left = () =>
    shelves
      .getByRole("button", { expanded: false })
      .evaluateAll((all) =>
        all.map((b) => Math.round(b.querySelector("b")!.getBoundingClientRect().x))
      );
  await expect.poll(async () => new Set(await left()).size).toBe(1);
  expect((await left()).length).toBeGreaterThan(2);
});
