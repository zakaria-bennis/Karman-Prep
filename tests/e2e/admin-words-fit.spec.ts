// Words the admin must be able to read whole, on a laptop, an iPad and a phone (the schools and admin
// sweep, 2027-01-01): a person's email address, the name of a workshop, and the page's name in the
// browser tab. As the seeded admin; the one school it opens is its own, made before and deleted after.
import { expect, test, type Locator } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(URL);
const SCHOOL = "E2E Words Fit High";
const RUNS_IT = "e2e_words_fit_admin";

const SIZES = [
  ["laptop", { viewport: { width: 1440, height: 900 } }],
  ["iPad", { viewport: { width: 820, height: 1180 }, hasTouch: true }],
  ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
  ["small phone", { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }],
] as const;

/** A route's first compile under `next dev`. */
const FIRST = { timeout: 75_000 };

/** How many lines the words take, and whether any are cut off. */
function measure(words: Locator) {
  return words.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
    return { lines: tops.size, cut: el.scrollWidth > el.clientWidth + 1 };
  });
}

const db = () => createClient(URL, SERVICE, { auth: { persistSession: false } });
async function removeSchool() {
  for (const gone of [
    await db().from("schools").delete().eq("name", SCHOOL),
    await db().from("users").delete().eq("clerk_id", RUNS_IT),
  ])
    expect(gone.error).toBeNull();
}
/** A school with time left and one administrator. */
async function makeSchool() {
  const day = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  const school = await db()
    .from("schools")
    .insert({ name: SCHOOL, free_until: day })
    .select("id")
    .single();
  expect(school.error).toBeNull();
  const email = `${RUNS_IT}@karman.local`;
  const person = await db()
    .from("users")
    .insert({ clerk_id: RUNS_IT, role: "tutor", first_name: "Ines", last_name: "Vale", email })
    .select("id")
    .single();
  expect(person.error).toBeNull();
  const member = await db()
    .from("school_members")
    .insert({ school_id: school.data!.id, user_id: person.data!.id, role: "admin" });
  expect(member.error).toBeNull();
}

for (const [size, use] of SIZES) {
  test.describe(`admin words fit, ${size}`, () => {
    test.use(use);
    test.afterAll(async () => {
      if (LOCAL && SERVICE) await removeSchool();
    });

    test("an email address is never cut in the middle", async ({ page }) => {
      await page.goto("/admin/people?q=dev-seed-mid%40karman.local");
      const row = page.getByRole("link", { name: /dev-seed-mid@karman\.local/ });
      await expect(row).toBeVisible(FIRST);
      await row.click();
      const email = page
        .getByRole("definition")
        .filter({ hasText: "dev-seed-mid@karman.local" })
        .first();
      await expect(email).toBeVisible(FIRST);
      expect(await measure(email)).toEqual({ lines: 1, cut: false });
    });

    test("a workshop's name is shown whole", async ({ page }) => {
      await page.goto("/admin/workshops");
      const rows = page.getByRole("button", { name: /No teacher|No recording|Recorded|Ready/ });
      await expect(rows.first()).toBeVisible(FIRST);
      const cut = await rows.evaluateAll((all) =>
        all.flatMap((row) =>
          [...row.querySelectorAll("*")]
            .filter((el) => el.children.length === 0 && el.textContent?.trim())
            .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
            .filter((el) => getComputedStyle(el).overflowX !== "visible")
            .map((el) => el.textContent)
        )
      );
      expect(cut).toEqual([]);
    });

    test("a school's window stays on the screen while it asks", async ({ page }) => {
      expect(LOCAL && !!SERVICE, "it makes its own school, in a local database only").toBe(true);
      await removeSchool();
      await makeSchool();
      await page.goto("/admin/schools");
      const manage = page
        .getByRole("listitem")
        .filter({ hasText: SCHOOL })
        .getByRole("button", { name: "Manage", exact: true });
      await expect(manage).toBeVisible(FIRST);
      const sheet = page.getByRole("dialog", { name: SCHOOL });
      await expect(async () => {
        await manage.click();
        await expect(sheet).toBeVisible({ timeout: 2_000 });
      }).toPass();
      const fits = (box: Locator) =>
        box.evaluate((el) => {
          const edge = el.getBoundingClientRect();
          return {
            inside: el.scrollWidth <= el.clientWidth,
            onScreen: edge.left >= 0 && edge.right <= window.innerWidth,
          };
        });
      const whole = { inside: true, onScreen: true };
      await sheet.getByRole("button", { name: "Mark paid" }).click();
      await expect(sheet.getByRole("button", { name: /^Paid until .*\?$/ })).toBeVisible();
      expect(await fits(sheet)).toEqual(whole);
      // the longest an administrator's address may be expected to be, in the question about them
      await sheet.getByRole("button", { name: "Remove", exact: true }).first().click();
      // asked in a window of its own, over the school's
      const question = page.getByRole("dialog", { name: /^Remove .*\?$/ });
      const asks = question.getByRole("heading", { name: /^Remove .*\?$/ });
      await expect(asks).toBeVisible();
      await asks.evaluate((el) => {
        el.textContent =
          "Remove wilhelmina.featherstonehaugh.administrator@northwestconsolidatedschooldistrict.example.org?";
      });
      expect(await fits(question)).toEqual(whole);
    });

    test("no tab of Money is cut, and a long name stays off the amount", async ({ page }) => {
      await page.goto("/admin/money?tab=pay");
      const tabs = page.getByRole("navigation", { name: "Money" });
      await expect(tabs).toBeVisible(FIRST);
      expect(await tabs.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      const line = page.locator("details > summary").first();
      await expect(line).toBeVisible(FIRST);
      const apart = await line.evaluate((el) => {
        const [name, sum] = [el.querySelector("span")!, el.querySelector("small")!];
        name.textContent = "Wilhelmina-Alexandrina Featherstonehaugh-Cholmondeley";
        const words = document.createRange();
        words.selectNodeContents(name);
        return words.getBoundingClientRect().right <= sum.getBoundingClientRect().left;
      });
      expect(apart).toBe(true);
    });

    test("the browser tab names the page once", async ({ page }) => {
      await page.goto("/admin/emails");
      await expect(page).toHaveTitle("Emails | Karman admin", FIRST);
    });
  });
}
