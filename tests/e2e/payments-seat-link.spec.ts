// The student's link to a paid Cohort seat: one seat on one account, and never another student's by mistake.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { FIRST_COHORT, MARCH_PROGRAM, NEXT_PROGRAMS, formatPrice } from "@/lib/marketing/offer";
import {
  SIZES,
  STRIPE_HOME,
  expectNoSideScroll,
  person,
  signIn,
  testDatabase,
} from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

/** A seat a parent without an account paid for. */
async function seat(student: string) {
  const claim = randomUUID();
  const { error } = await db!.from("seat_reservations").insert({
    ...{ filled_by: "parent", parent_email: `e2e.${claim}@karman.local`, parent_name: "Mara Test" },
    ...{ student_first_name: student, program_id: NEXT_PROGRAMS[0].id, payment_option: "full" },
    ...{ status: "paid", paid_at: new Date().toISOString(), claim_token: claim },
  });
  if (error) throw new Error(`test seat: ${error.message}`);
  const holder = async () =>
    (await db!.from("seat_reservations").select("clerk_user_id").eq("claim_token", claim).single())
      .data?.clerk_user_id ?? null;
  return { link: `/reserve/claim?r=${claim}`, holder };
}

for (const [size, look] of Object.entries(SIZES))
  test.describe(size, () => {
    test.use(look);

    test("a seat bought under another name asks first, and an account takes one seat", async ({
      page,
      context,
      baseURL,
    }) => {
      const kid = await person(db!, "Theo");
      await signIn(context, kid, baseURL!);
      const first = await seat("Theodore");
      await page.goto(first.link);
      const yes = page.getByRole("link", { name: "I'm Theodore, add my seat" });
      await expect(yes).toBeVisible();
      await expectNoSideScroll(page);
      expect(await first.holder()).toBeNull();
      await yes.click();
      await expect.poll(first.holder).toBe(kid.clerkId);

      const second = await seat("Theo");
      await page.goto(second.link);
      await expect(page).toHaveURL(/\/join\/seat/);
      await expect(page.getByText(/already/).first()).toBeVisible();
      await expectNoSideScroll(page);
      expect(await second.holder()).toBeNull();
    });

    test("a student who paid the deposit sees what is still to come, and opens that card", async ({
      page,
      context,
      baseURL,
    }) => {
      const kid = await person(db!, "Ines");
      const { error } = await db!.from("seat_reservations").insert({
        ...{
          filled_by: "student",
          student_first_name: "Ines",
          parent_email: `e2e.${kid.id}@karman.local`,
        },
        ...{ status: "paid", program_id: FIRST_COHORT.id, payment_option: "installments" },
        ...{ paid_at: new Date().toISOString(), stripe_customer_id: "cus_e2e_seat" },
        ...{ clerk_user_id: kid.clerkId, details: { buyer: kid.clerkId } },
      });
      expect(error).toBeNull();
      await signIn(context, kid, baseURL!);
      await page.goto("/billing");
      const { count, amount } = MARCH_PROGRAM.installments;
      await expect(
        page.getByText(`${count} payments of ${formatPrice(amount)} to come`)
      ).toBeVisible();
      await expectNoSideScroll(page);
      await page.getByRole("button", { name: "Card and invoices" }).click();
      await expect(page).toHaveURL(new RegExp(`^${STRIPE_HOME}/portal/`));
    });
  });
