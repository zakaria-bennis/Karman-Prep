// The ways a family pays, from the button to the plan being on, on a computer, an iPad and a phone.
// No money moves: the made-up Stripe answers (support/fake-stripe).
import { expect, test } from "@playwright/test";
import { PRIVATE_PACKAGES, PRO_PLAN, PRO_TERMS, formatPrice } from "@/lib/marketing/offer";
import {
  SIZES,
  checkoutIn,
  expectNoSideScroll,
  fillCard,
  held,
  person,
  signIn,
  takenFrom,
  testDatabase,
} from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

for (const [size, look] of Object.entries(SIZES))
  test.describe(size, () => {
    test.use(look);

    test("Pro: a refused card, then another, and the free days begin once", async ({
      page,
      context,
      baseURL,
    }) => {
      const who = await person(db!, "Nadia");
      await signIn(context, who, baseURL!);
      await page.goto("/checkout/start?plan=pro&term=quarter");
      const quarter = PRO_TERMS.find((t) => t.term === "quarter")!;
      await expect(
        page.getByText(`Your first payment, ${formatPrice(quarter.price)}.`)
      ).toBeVisible();
      // read before paying: how often it renews, for how much, and how to stop
      await expect(
        page.getByText(`Renews every 3 months for ${formatPrice(quarter.price)} until you cancel.`)
      ).toBeVisible();
      await expectNoSideScroll(page);

      const go = page.getByRole("button", { name: "Start my free trial" });
      await fillCard(page, "4000000000000002");
      await go.click();
      await expect(page.getByText(/declined/i).first()).toBeVisible();
      expect(await held(db!, who)).toEqual([]);

      await fillCard(page);
      await go.dblclick();
      await expect(page.getByText(/Congratulations/)).toBeVisible();
      await expect.poll(() => held(db!, who)).toEqual([PRO_PLAN.id]);
      expect(await takenFrom(checkoutIn(page))).toEqual([]);

      // a second time nothing is bought, and the plan screen says why
      await page.goto("/checkout/start?plan=pro&term=month");
      await expect(page.getByText(/You already have a Pro plan/)).toBeVisible();
    });

    test("Private 10: paid once, though the button is pressed twice", async ({
      page,
      context,
      baseURL,
    }) => {
      const pack = PRIVATE_PACKAGES[0];
      const who = await person(db!, "Kwame");
      await signIn(context, who, baseURL!);
      await page.goto(`/checkout/start?plan=${pack.id}`);
      await expectNoSideScroll(page);
      await fillCard(page);
      await page.getByRole("button", { name: `Pay ${formatPrice(pack.price)}` }).dblclick();
      await expect(page.getByRole("heading", { name: /we choose your tutor/ })).toBeVisible();
      await expect.poll(() => held(db!, who)).toEqual([pack.id]);
      expect(await takenFrom(checkoutIn(page))).toEqual([pack.price]);
    });

    test("hours on a page left open: a Pro plan bought meanwhile is not ended without a word", async ({
      page,
      context,
      baseURL,
    }) => {
      const pack = PRIVATE_PACKAGES[0];
      const who = await person(db!, "Theo");
      await signIn(context, who, baseURL!);
      await page.goto(`/checkout/start?plan=${pack.id}`);
      const checkout = checkoutIn(page);
      await fillCard(page);
      const other = await context.newPage();
      await other.goto("/checkout/start?plan=pro&term=month");
      await fillCard(other);
      await other.getByRole("button", { name: "Start my free trial" }).click();
      await expect.poll(() => held(db!, who)).toEqual(["pro"]);

      const pay = page.getByRole("button", { name: `Pay ${formatPrice(pack.price)}` });
      await pay.click();
      await expect(page.getByText(/^Nothing was charged\./)).toBeVisible();
      await expect(page.getByText(/Your Pro plan ends once this is paid/).first()).toBeVisible();
      expect(await takenFrom(checkout)).toEqual([]);
      expect(await held(db!, who)).toEqual(["pro"]);
      await expectNoSideScroll(page);
      // told, they may still choose it
      await fillCard(page);
      await pay.click();
      await expect.poll(() => held(db!, who)).toEqual([pack.id]);
      expect(await takenFrom(checkout)).toEqual([pack.price]);
    });

    test("the bank asks if it is you: nothing is paid after a no, and once after a yes", async ({
      page,
      context,
      baseURL,
    }) => {
      const pack = PRIVATE_PACKAGES[0];
      const who = await person(db!, "Ada");
      await signIn(context, who, baseURL!);
      await page.goto(`/checkout/start?plan=${pack.id}`);
      const checkout = checkoutIn(page);
      await fillCard(page, "4000002500003155");
      const pay = page.getByRole("button", { name: `Pay ${formatPrice(pack.price)}` });
      await pay.click();
      await page.getByRole("button", { name: "Refuse payment" }).click();
      await expect(page.getByText(/unable to authenticate/i).first()).toBeVisible();
      expect(await held(db!, who)).toEqual([]);
      expect(await takenFrom(checkout)).toEqual([]);

      await pay.click();
      await page.getByRole("button", { name: "Approve payment" }).click();
      await expect(page.getByRole("heading", { name: /we choose your tutor/ })).toBeVisible();
      await expect.poll(() => held(db!, who)).toEqual([pack.id]);
      expect(await takenFrom(checkout)).toEqual([pack.price]);
    });
  });
