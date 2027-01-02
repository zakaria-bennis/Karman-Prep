// What a family reads before it pays and right after: whose hours, how many, hours somebody else just bought, and the
// plan length it picked (2027-01-01).
import { expect, test } from "@playwright/test";
import { PRIVATE_PACKAGES, PRO_TERMS, formatPrice } from "@/lib/marketing/offer";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import {
  SIZES,
  expectNoSideScroll,
  fillCard,
  held,
  person,
  signIn,
  testDatabase,
  type Person,
} from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

const follow = async (parent: Person, kid: Person) => {
  const { error } = await db!
    .from("parent_student_links")
    .insert({ parent_user_id: parent.id, student_user_id: kid.id });
  expect(error).toBeNull();
};
const TWICE = RESERVE.payPage.errors.twice;
const PACK = PRIVATE_PACKAGES[0];
const YEAR = PRO_TERMS.find((t) => t.term === "year")!;

for (const [size, look] of Object.entries(SIZES))
  test.describe(size, () => {
    test.use(look);

    test("two parents buy for one child: the second is told before paying, and can go on", async ({
      browser,
      baseURL,
    }) => {
      const kid = await person(db!, "Liam");
      const open = async (name: string) => {
        const parent = await person(db!, name, "parent");
        await follow(parent, kid);
        const context = await browser.newContext({ ...look, baseURL });
        await signIn(context, parent, baseURL!);
        const page = await context.newPage();
        await page.goto(`/checkout/start?plan=${PACK.id}`);
        await expect(page.getByRole("heading", { name: `${PACK.name} for Liam` })).toBeVisible();
        await expect(page.getByText(`${PACK.hours} hours for Liam`)).toBeVisible();
        return page;
      };
      // both pages are open before anyone pays
      const [mum, dad] = [await open("Mara"), await open("Dev")];
      const told = (page: typeof mum) =>
        page.getByText(`${PACK.hours} hours were just added for Liam`).first();
      await expect(told(dad)).toHaveCount(0);
      const pay = (page: typeof mum) => page.getByRole("button", { name: /^Pay \$/ });
      await fillCard(mum);
      await pay(mum).click();
      await expect(mum.getByText(`You paid ${formatPrice(PACK.price)} for`)).toBeVisible();
      await expect(mum.getByRole("heading", { name: /we choose Liam's tutor/ })).toBeVisible();
      await expect.poll(() => held(db!, kid)).toEqual([PACK.id]);

      // pressed on a page from before: nothing is charged, and the page says what happened
      await fillCard(dad);
      await pay(dad).click();
      await expect(dad.getByRole("alert").getByText(/^Nothing was charged/)).toBeInViewport();
      await expect(told(dad)).toBeVisible();
      await expectNoSideScroll(dad);
      expect(await held(db!, kid)).toEqual([PACK.id]);

      // they wanted more: the second press goes through
      await fillCard(dad);
      await pay(dad).click();
      await expect.poll(() => held(db!, kid)).toEqual([PACK.id, PACK.id]);
      for (const page of [mum, dad]) await page.context().close();
    });

    test("Pay pressed on two devices at the same moment takes the hours once", async ({
      browser,
      baseURL,
    }) => {
      const kid = await person(db!, "Cal");
      const parent = await person(db!, "June", "parent");
      await follow(parent, kid);
      const open = async () => {
        const context = await browser.newContext({ ...look, baseURL });
        await signIn(context, parent, baseURL!);
        const page = await context.newPage();
        await page.goto(`/checkout/start?plan=${PACK.id}`);
        await fillCard(page);
        return page;
      };
      const devices = [await open(), await open()];
      const pay = (page: (typeof devices)[0]) => page.getByRole("button", { name: /^Pay \$/ });
      for (const page of devices) await expect(pay(page)).toBeEnabled();
      await Promise.all(devices.map((page) => pay(page).click()));
      // both end on "paid": one took the money, the other says that it did not take it again
      for (const page of devices)
        await expect(
          page.getByText(`You paid ${formatPrice(PACK.price)} for`).first()
        ).toBeVisible();
      await expect
        .poll(async () => {
          const said = await Promise.all(devices.map((page) => page.getByText(TWICE).count()));
          return said.reduce((a, b) => a + b);
        })
        .toBe(1);
      expect(await held(db!, kid)).toEqual([PACK.id]);
      for (const page of devices) await page.context().close();
    });

    test("a parent and the child who pay for the same hours at the same moment pay once", async ({
      browser,
      baseURL,
    }) => {
      const kid = await person(db!, "Cal");
      const parent = await person(db!, "June", "parent");
      await follow(parent, kid);
      const open = async (who: typeof kid) => {
        const context = await browser.newContext({ ...look, baseURL });
        await signIn(context, who, baseURL!);
        const page = await context.newPage();
        await page.goto(`/checkout/start?plan=${PACK.id}`);
        await fillCard(page);
        return page;
      };
      const pages = [await open(parent), await open(kid)];
      const pay = (page: (typeof pages)[0]) => page.getByRole("button", { name: /^Pay \$/ });
      for (const page of pages) await expect(pay(page)).toBeEnabled();
      await Promise.all(pages.map((page) => pay(page).click()));
      // each is answered: paid, or told that nothing was taken
      const answer = (page: (typeof pages)[0]) =>
        page
          .getByText(`You paid ${formatPrice(PACK.price)} for`)
          .or(page.getByText(/nothing was charged|weren't charged/i))
          .first();
      for (const page of pages) await expect(answer(page)).toBeVisible({ timeout: 30_000 });
      expect((await held(db!, kid)).length).toBeLessThanOrEqual(1);
      for (const page of pages) await page.context().close();
    });

    test("a new account that never said whose it is, is asked, and a parent stays a parent", async ({
      page,
      context,
      baseURL,
    }) => {
      const who = await person(db!, "Rosa");
      // as sign-up leaves it: nothing answered, no portal opened
      await db!.from("users").update({ onboarding_completed_at: null }).eq("id", who.id);
      await db!.from("student_settings").update({ welcomed_at: null }).eq("user_id", who.id);
      await signIn(context, who, baseURL!);
      await page.goto("/checkout/start?plan=pro&term=year");
      await expect(page.getByRole("heading", { name: "Who is this for?" })).toBeVisible();
      await expectNoSideScroll(page);
      await page.getByRole("button", { name: /I'm the parent/ }).click();
      await expect(page).toHaveURL(/\/dashboard\/parent\?buy=pro/);
      const { data } = await db!.from("users").select("role").eq("id", who.id).single();
      expect(data?.role).toBe("parent");
      expect(await held(db!, who)).toEqual([]);
    });

    test("a parent's 12 months from Pricing are still picked where they pay", async ({
      page,
      context,
      baseURL,
    }) => {
      const parent = await person(db!, "Ines", "parent");
      await follow(parent, await person(db!, "Uma"));
      await signIn(context, parent, baseURL!);
      await page.goto("/checkout/start?plan=pro&term=year");
      await expect(page.getByRole("heading", { name: "Pro for Uma" })).toBeVisible();
      await expect(page.locator('input[name="term"]:checked')).toHaveValue("year");
      // beside the button, with nothing scrolled: what comes after today's $0
      await expect(page.getByText(`Then ${formatPrice(YEAR.price)} once on`)).toBeInViewport();
      await expectNoSideScroll(page);
    });
  });
