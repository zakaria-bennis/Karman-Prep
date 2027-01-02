// Pro for 12 months beside a Cohort seat, then a shorter length: the page says before Save that the seat ends the plan
// and that there is no way back, and names the smaller sum right after.
import { expect, test } from "@playwright/test";
import { FIRST_COHORT, PRO_TERMS } from "@/lib/marketing/offer";
import { payPath, payToken } from "@/lib/checkout/pay-link";
import {
  PAY_LINK_SECRET,
  SIZES,
  STRIPE_HOME,
  expectNoSideScroll,
  follow,
  newCard,
  person,
  signIn,
  testDatabase,
} from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

for (const [size, look] of Object.entries(SIZES))
  test.describe(size, () => {
    test.use(look);

    test("12 months changed to 3 beside a seat says what it becomes, before and after", async ({
      page,
      context,
      baseURL,
    }, info) => {
      const [parent, kid] = [await person(db!, "Omar", "parent"), await person(db!, "Zane")];
      await follow(db!, parent, kid);
      const { error } = await db!.from("seat_reservations").insert({
        ...{ filled_by: "parent", parent_email: `e2e.${parent.id}@karman.local` },
        ...{ parent_name: "Omar", student_first_name: "Zane", status: "paid" },
        ...{ program_id: FIRST_COHORT.id, payment_option: "installments" },
        ...{ paid_at: new Date().toISOString(), clerk_user_id: kid.clerkId },
        ...{ details: { buyer: parent.clerkId }, claimed_at: new Date().toISOString() },
        ...{ stripe_checkout_session_id: `cs_e2e_${kid.id}` },
      });
      expect(error).toBeNull();
      // opened by its link, the seat is a plan of the student's own too
      const grant = await db!.from("plan_grants").insert({
        ...{ user_id: kid.clerkId, plan_id: "cohort", source: "purchase" },
        ...{ source_ref: `cs_e2e_${kid.id}` },
      });
      expect(grant.error).toBeNull();
      // and the terms it was sold on: Pro opens before the first class, not today
      const terms = await db!.from("cohort_deposits").insert({
        ...{ checkout_session_id: `cs_e2e_${kid.id}`, program_id: FIRST_COHORT.id },
        ...{ start_day: FIRST_COHORT.startDate, paid_at: new Date().toISOString() },
        full_month_before: true,
      });
      expect(terms.error).toBeNull();
      await signIn(context, parent, baseURL!);
      await page.goto(`${payPath(payToken(kid.id, PAY_LINK_SECRET)!)}?term=year`);
      await page.getByRole("button", { name: "Start the free trial" }).click();
      await expect(page).toHaveURL(new RegExp(`^${STRIPE_HOME}`));
      await page.getByLabel(/card/i).fill(newCard());
      await page.getByRole("button", { name: /^Pay/ }).click();
      await expect(page.getByRole("heading", { name: "Zane has Pro" })).toBeVisible();

      await page.goto("/dashboard/parent?page=account");
      await page.getByRole("button", { name: "Change length" }).click();
      const oneWay = page.getByText(/This plan ends that day\..+You can't go back to 12 months/);
      await expect(oneWay).toHaveCount(0);
      await page.getByRole("radio", { name: /every 3 months/ }).click();
      await expect(oneWay).toBeVisible();
      await expectNoSideScroll(page);
      await info.attach("before-save", { body: await page.screenshot(), contentType: "image/png" });
      await page.getByRole("button", { name: "Save" }).click();

      await expect(page.getByText("Plan ends", { exact: true })).toBeVisible();
      const first = page.getByText(/\$\d+\.\d\d/).first();
      await expect(first).toBeVisible();
      const whole = PRO_TERMS.find((t) => t.term === "quarter")!.price;
      expect(Number((await first.innerText()).match(/\$(\d+\.\d\d)/)![1])).toBeLessThan(whole);
      await expectNoSideScroll(page);
      await info.attach("after-save", { body: await page.screenshot(), contentType: "image/png" });
    });
  });
