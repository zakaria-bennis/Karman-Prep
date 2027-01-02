// A parent and a student find each other through a link: no, then yes, then disconnected; and a code from the founder
// turns Pro on. Each person on their own device (2027-01-01).
import { createHash } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { SIZES, expectNoSideScroll, held, person, signIn, testDatabase } from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

/** The link a parent makes and copies, read from what was copied. */
async function linkFor(page: Page, name: string): Promise<{ words: string; path: string }> {
  await page.evaluate(() => {
    const w = window as unknown as { copied: string };
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (t: string) => void (w.copied = t) },
      configurable: true,
    });
  });
  await page.getByRole("button", { name: "Send invitation link" }).click();
  await page.getByLabel(/first name/i).fill(name);
  await page.getByRole("button", { name: "Send invitation link" }).click();
  await expect(page.getByText(/Link copied/)).toBeVisible();
  const words = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  return { words, path: /\/join\/student\/\S+/.exec(words)![0] };
}

for (const [size, look] of Object.entries(SIZES))
  test.describe(size, () => {
    test.use(look);

    const device = async (
      browser: Browser,
      who: Awaited<ReturnType<typeof person>>,
      at: string
    ) => {
      const context = await browser.newContext({ ...look, baseURL: at });
      await signIn(context, who, at);
      return context.newPage();
    };

    test("a student says no, then yes, and the parent disconnects", async ({
      browser,
      baseURL,
    }) => {
      const parent = await person(db!, "Dana", "parent");
      const kid = await person(db!, "Milo");
      const mother = await device(browser, parent, baseURL!);
      const son = await device(browser, kid, baseURL!);

      await mother.goto("/dashboard/parent");
      const first = await linkFor(mother, "Milo");
      expect(first.words).toMatch(/connect with me/);
      await son.goto(first.path);
      await expect(son.getByRole("heading", { name: "Dana invited you" })).toBeVisible();
      await expectNoSideScroll(son);
      await son.getByRole("button", { name: "Don’t connect" }).click();
      await expect(son).not.toHaveURL(/join\/student/);

      // the first page says so, not only Account
      await mother.reload();
      await expect(mother.getByText("Milo declined your request")).toBeVisible();
      await expectNoSideScroll(mother);

      const second = await linkFor(mother, "Milo");
      await son.goto(second.path);
      await son.getByRole("button", { name: "Connect", exact: true }).click();
      await expect(son).not.toHaveURL(/join\/student/);
      await mother.goto("/dashboard/parent?page=account");
      await mother.getByRole("button", { name: "Disconnect" }).click();
      await expect(mother.getByText(/You stop seeing Milo/)).toBeVisible();
      await mother.getByRole("button", { name: "Disconnect" }).click();
      await expect(mother.getByText(/You stop seeing Milo/)).toHaveCount(0);
      const links = async () => {
        const { data } = await db!
          .from("parent_student_links")
          .select("student_user_id")
          .eq("parent_user_id", parent.id);
        return data?.length;
      };
      await expect.poll(links).toBe(0);
      // a link works once
      await son.goto(second.path);
      await expect(son.getByRole("button", { name: "Connect", exact: true })).toHaveCount(0);
    });

    test("a code from the founder turns Pro on, once", async ({ browser, baseURL }) => {
      const kid = await person(db!, "Sam");
      const late = await person(db!, "Lee");
      const code = `E2E${kid.clerkId
        .slice(-9)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")}`;
      const { error } = await db!.from("access_codes").insert({
        ...{ code_hash: createHash("sha256").update(code).digest("hex"), plan_id: "pro" },
        ...{ label: "e2e", max_uses: 1, grant_days: 30 },
      });
      expect(error).toBeNull();
      for (const who of [kid, late]) {
        const page = await device(browser, who, baseURL!);
        await page.goto("/dashboard/student?page=account&folder=people");
        const box = page.getByRole("textbox", { name: "Code", exact: true });
        const go = page.getByRole("button", { name: "Use code" });
        // typed before the page is ready the button stays off: typed again, as a person would
        await expect(async () => {
          await box.fill("");
          await box.fill(`${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase());
          await expect(go).toBeEnabled({ timeout: 500 });
        }).toPass();
        await go.click();
        await expect(
          page.getByText(who === kid ? /Your Pro plan is on until/ : /used as many times/)
        ).toBeVisible();
      }
      expect(await held(db!, kid)).toEqual(["pro"]);
      expect(await held(db!, late)).toEqual([]);
    });
  });
