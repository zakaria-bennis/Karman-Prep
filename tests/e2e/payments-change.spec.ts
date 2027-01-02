// A paid Pro plan changed by its owner: another length, canceled, kept again, and run to its end. What the plan
// screen says is checked beside what the made-up Stripe really takes.
import { expect, test } from "@playwright/test";
import { PRO_PLAN, PRO_TERMS, formatPrice } from "@/lib/marketing/offer";
import { REASON_WORDS, WORDS } from "@/app/dashboard/student/_portal/billing/words";
import {
  SIZES,
  checkoutIn,
  expectNoSideScroll,
  fillCard,
  held,
  person,
  signIn,
  stripe,
  takenFrom,
  testDatabase,
} from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

const PLAN = "/dashboard/student?page=account&folder=plan";
const price = (term: string) => PRO_TERMS.find((t) => t.term === term)!.price;

for (const [size, look] of Object.entries(SIZES))
  test.describe(size, () => {
    test.use(look);

    test("monthly goes to 3 months at the next payment, is canceled, kept, and then ended", async ({
      page,
      context,
      baseURL,
    }) => {
      const who = await person(db!, "Yuki");
      await signIn(context, who, baseURL!);
      await page.goto("/checkout/start?plan=pro&term=month");
      await fillCard(page);
      await page.getByRole("button", { name: "Start my free trial" }).click();
      await expect(page.getByText(/Congratulations/)).toBeVisible();
      const checkout = checkoutIn(page);
      const row = async () =>
        (
          await db!
            .from("subscriptions")
            .select("stripe_subscription_id, billing_term, status, cancel_at_period_end")
            .eq("user_id", who.clerkId)
            .single()
        ).data!;
      await expect.poll(() => held(db!, who)).toEqual([PRO_PLAN.id]);
      const subscription = (await row()).stripe_subscription_id;
      await stripe("renew", { subscription });
      await expect.poll(async () => (await row()).status).toBe("active");
      expect(await takenFrom(checkout)).toEqual([price("month")]);

      await page.goto(PLAN);
      await page.getByRole("button", { name: WORDS.lengthChange }).click();
      await page.getByRole("radio", { name: /every 3 months/ }).click();
      await page.getByRole("button", { name: WORDS.lengthSave, exact: true }).click();
      const waiting = page.getByText(`Changes to ${formatPrice(price("quarter"))} every 3 months`);
      await expect(waiting).toBeVisible();
      await page.reload();
      await expect(waiting).toBeVisible();
      await expectNoSideScroll(page);
      // nothing more is taken until the next payment, and then only the new price
      expect(await takenFrom(checkout)).toEqual([price("month")]);
      await stripe("renew", { subscription });
      await expect.poll(async () => (await row()).billing_term).toBe("quarter");
      expect(await takenFrom(checkout)).toEqual([price("month"), price("quarter")]);

      await page.goto(PLAN);
      await page.getByRole("button", { name: WORDS.cancel, exact: true }).click();
      await page.getByRole("radio", { name: Object.values(REASON_WORDS)[0]! }).click();
      await page.getByRole("button", { name: WORDS.confirm }).click();
      await expect(page.getByText(/Your plan ends on/)).toBeVisible();
      await expect.poll(async () => (await row()).cancel_at_period_end).toBe(true);
      await page.reload();
      await page.getByRole("button", { name: WORDS.keep }).click();
      await expect(page.getByText(/^Kept\./)).toBeVisible();
      await expect.poll(async () => (await row()).cancel_at_period_end).toBe(false);

      await stripe("cancel", { subscription });
      await expect.poll(async () => (await row()).cancel_at_period_end).toBe(true);
      await stripe("renew", { subscription });
      await expect.poll(() => held(db!, who)).toEqual([]);
      expect(await takenFrom(checkout)).toEqual([price("month"), price("quarter")]);
    });
  });
