// A parent pays through the link their student sends, and a Cohort seat open on two screens is paid once.
import { expect, test } from "@playwright/test";
import {
  FIRST_COHORT,
  MARCH_PROGRAM,
  PRO_PLAN,
  PRO_TERMS,
  formatPrice,
} from "@/lib/marketing/offer";
import { paidKey, payPath, payToken } from "@/lib/checkout/pay-link";
import {
  PAY_LINK_SECRET,
  SIZES,
  STRIPE_HOME,
  cohortFor,
  expectNoSideScroll,
  follow,
  held,
  newCard,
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

    test("a parent with no account pays for Pro through the student's link", async ({
      browser,
      page,
      context,
      baseURL,
    }) => {
      const kid = await person(db!, "Milo");
      // an account nobody has: the link alone is enough
      await context.addCookies([{ name: "kp-dev-as", value: "nobody", url: baseURL! }]);
      await page.goto(payPath(payToken(kid.id, PAY_LINK_SECRET)!));
      await expect(page.getByRole("heading", { name: "Pro for Milo" })).toBeVisible();
      const year = PRO_TERMS.find((t) => t.term === "year")!;
      await page.getByText("12 months", { exact: true }).click();
      await expect(
        page.getByText(new RegExp(`\\${formatPrice(year.price)}`)).first()
      ).toBeVisible();
      await expectNoSideScroll(page);
      await page.getByRole("button", { name: "Start the free trial" }).click();
      await expect(page).toHaveURL(new RegExp(`^${STRIPE_HOME}`));
      await page.getByLabel("Email").fill("parent.of.milo@karman.local");
      await page.getByLabel(/card/i).fill(newCard());
      await page.getByRole("button", { name: /^Pay/ }).click();
      await expect(page.getByRole("heading", { name: "Milo has Pro" })).toBeVisible();
      await expect.poll(() => held(db!, kid)).toEqual([PRO_PLAN.id]);
      await expectNoSideScroll(page);

      // the address of this page, on anyone else's browser, shows nothing of the payment and opens no billing
      const card = { name: "Card and cancelling" };
      await expect(page.getByRole("button", card)).toBeVisible();
      await expect(page.getByText(/You pay nothing until/)).toBeVisible();
      const address = page.url();
      const stranger = await browser.newContext(look);
      await stranger.addCookies([{ name: "kp-dev-as", value: "nobody", url: baseURL! }]);
      const theirs = await stranger.newPage();
      await theirs.goto(address);
      await expect(theirs.getByText(/the link in our email to you/)).toBeVisible();
      await expect(theirs.getByRole("button", card)).toHaveCount(0);
      await expect(theirs.getByText(/You pay nothing until/)).toHaveCount(0);
      await expectNoSideScroll(theirs);
      // the link in the payer's email opens it on any device
      const id = new URL(address).searchParams.get("paid")!;
      await theirs.goto(`${address}&k=${paidKey(id, PAY_LINK_SECRET)}`);
      await theirs.getByRole("button", card).click();
      await expect(theirs).toHaveURL(new RegExp(`^${STRIPE_HOME}/portal/`));
      await stranger.close();

      // the link is then closed: nobody pays a second time
      await page.goto(payPath(payToken(kid.id, PAY_LINK_SECRET)!));
      await expect(page.getByRole("button", { name: /Start the free trial|^Pay/ })).toHaveCount(0);
    });

    test("the trial button works before the page's scripts have come", async ({
      browser,
      baseURL,
    }) => {
      const kid = await person(db!, "Milo");
      const slow = await browser.newContext({ ...look, javaScriptEnabled: false });
      await slow.addCookies([{ name: "kp-dev-as", value: "nobody", url: baseURL! }]);
      const page = await slow.newPage();
      await page.goto(payPath(payToken(kid.id, PAY_LINK_SECRET)!));
      await page.getByRole("button", { name: "Start the free trial" }).press("Enter");
      await expect(page).toHaveURL(new RegExp(`^${STRIPE_HOME}`));
      await slow.close();
    });

    test("the same student's Pro paid in two tabs is one plan, and the second takes nothing", async ({
      page,
      context,
      baseURL,
    }) => {
      const kid = await person(db!, "Milo");
      await context.addCookies([{ name: "kp-dev-as", value: "nobody", url: baseURL! }]);
      const other = await context.newPage();
      // both are at the payment before either is paid
      for (const tab of [page, other]) {
        await tab.goto(payPath(payToken(kid.id, PAY_LINK_SECRET)!));
        await tab.getByRole("button", { name: "Start the free trial" }).click();
        await expect(tab).toHaveURL(new RegExp(`^${STRIPE_HOME}`));
      }
      // one card for both: its free days are used by the first, so the second would be charged at once
      const card = newCard();
      const pay = async (tab: typeof page) => {
        await tab.getByLabel("Email").fill("parent.of.milo@karman.local");
        await tab.getByLabel(/card/i).fill(card);
        await tab.getByRole("button", { name: /^Pay/ }).click();
      };
      await pay(page);
      await expect(page.getByRole("heading", { name: "Milo has Pro" })).toBeVisible();
      await expect.poll(() => held(db!, kid)).toEqual([PRO_PLAN.id]);
      const session = /cs_test_[a-z0-9]+/.exec(other.url())![0];
      await pay(other);
      await expect(other.getByRole("heading", { name: "Milo already has Pro" })).toBeVisible();
      await expect(other.getByText(/Nothing was charged for it/)).toBeVisible();
      await expectNoSideScroll(other);
      expect((await takenFrom(session)).filter(Boolean)).toEqual([]);
      const live = async () => {
        const { data } = await db!
          .from("subscriptions")
          .select("status")
          .eq("user_id", kid.clerkId)
          .in("status", ["trialing", "active"]);
        return data?.length;
      };
      await expect.poll(live).toBe(1);
    });

    test("a student's own payment page left open while a parent pays says that nothing was charged", async ({
      page,
      context,
      browser,
      baseURL,
    }) => {
      const kid = await person(db!, "Milo");
      await signIn(context, kid, baseURL!);
      await page.goto("/checkout/start?plan=pro&term=month");
      await expect(page).toHaveURL(/\/checkout\/pay\?s=/);
      const elsewhere = await browser.newContext(look);
      await elsewhere.addCookies([{ name: "kp-dev-as", value: "nobody", url: baseURL! }]);
      const parent = await elsewhere.newPage();
      await parent.goto(payPath(payToken(kid.id, PAY_LINK_SECRET)!));
      await parent.getByRole("button", { name: "Start the free trial" }).click();
      await parent.getByLabel("Email").fill("parent.of.milo@karman.local");
      await parent.getByLabel(/card/i).fill(newCard());
      await parent.getByRole("button", { name: /^Pay/ }).click();
      await expect(parent.getByRole("heading", { name: "Milo has Pro" })).toBeVisible();
      await expect.poll(() => held(db!, kid)).toEqual([PRO_PLAN.id]);
      await elsewhere.close();
      await page.reload();
      await expect(page.getByText(/Nothing was charged for it/)).toBeVisible();
      await expect(page.getByText(/Congratulations/)).toHaveCount(0);
      await expectNoSideScroll(page);
    });

    test("Pro for a child whose Cohort link is still unopened says the day it ends, before paying", async ({
      page,
      context,
      baseURL,
    }) => {
      const [parent, kid] = [await person(db!, "Grace", "parent"), await person(db!, "Milo")];
      await follow(db!, parent, kid);
      const { error } = await db!.from("seat_reservations").insert({
        ...{ filled_by: "parent", parent_email: "grace@karman.local", parent_name: "Grace" },
        ...{ parent_phone: "+15125550143", student_first_name: "Milo", status: "paid" },
        ...{ program_id: FIRST_COHORT.id, payment_option: "installments" },
        ...{ paid_at: new Date().toISOString(), details: { buyer: parent.clerkId } },
      });
      expect(error).toBeNull();
      await signIn(context, parent, baseURL!);
      await page.goto(`/dashboard/parent?child=${kid.id}&page=account`);
      await page.getByRole("link", { name: "Get Pro" }).click();
      const said = page.getByText(/Milo's Cohort .+ This plan ends/);
      await expect(said).toBeVisible();
      await expect(said).toContainText("isn't refunded");
      // and the one trial a card has, with the sum it pays today without one
      await expect(
        page.getByText(/\$0 today, or \$\d+ today if your card or payment account already had/)
      ).toBeVisible();
      await expectNoSideScroll(page);
    });

    test("a parent who pays and disconnects still sees the plan, and can cancel it", async ({
      page,
      context,
      baseURL,
    }) => {
      const parent = await person(db!, "Paula", "parent");
      const kid = await person(db!, "Milo");
      await db!
        .from("parent_student_links")
        .insert({ parent_user_id: parent.id, student_user_id: kid.id });
      await signIn(context, parent, baseURL!);
      await page.goto(payPath(payToken(kid.id, PAY_LINK_SECRET)!));
      await page.getByRole("button", { name: "Start the free trial" }).click();
      await expect(page).toHaveURL(new RegExp(`^${STRIPE_HOME}`));
      // signed in, their own email stands there already (Stripe keeps it as it is)
      await expect(page.getByLabel("Email")).toHaveValue(/@karman\.local$/);
      await page.getByLabel(/card/i).fill(newCard());
      await page.getByRole("button", { name: /^Pay/ }).click();
      await expect(page.getByRole("heading", { name: "Milo has Pro" })).toBeVisible();

      // connected, the plan stands on the student's own card, not twice
      await page.goto("/dashboard/parent?page=account");
      await expect(page.getByText("Plans you pay for")).toHaveCount(0);
      await page.getByRole("button", { name: "Disconnect" }).click();
      await expect(
        page.getByText(/You pay for their Pro, and it goes on until you cancel it/)
      ).toBeVisible();
      await page.getByRole("button", { name: "Disconnect" }).click();

      const plan = page.getByRole("button", { name: "Card or cancel" });
      await expect(page.getByText("Pro for Milo")).toBeVisible();
      await expectNoSideScroll(page);
      await plan.click();
      await expect(page).toHaveURL(new RegExp(`^${STRIPE_HOME}/portal/`));
      await page.getByRole("button", { name: /cancel/i }).click();
      const ends = async () => {
        const { data } = await db!
          .from("subscriptions")
          .select("cancel_at, cancel_at_period_end")
          .eq("user_id", kid.clerkId)
          .single();
        return !!(data?.cancel_at || data?.cancel_at_period_end);
      };
      await expect.poll(ends).toBe(true);
    });

    test("a Cohort seat open on two screens is paid once", async ({ page, context, baseURL }) => {
      const who = await person(db!, "Ines");
      const cohort = await cohortFor(db!, who);
      await signIn(context, who, baseURL!);
      const seat = `/checkout/start?plan=cohort&cohortId=${cohort}&payment=full`;
      const ids: string[] = [];
      for (let i = 0; i < 2; i++) {
        await page.goto(seat);
        await expect(page).toHaveURL(new RegExp(`^${STRIPE_HOME}`));
        ids.push(/cs_test_[a-z0-9]+/.exec(page.url())![0]);
      }
      const answers = await Promise.all(
        ids.map((session) =>
          fetch(`${STRIPE_HOME}/_test/pay`, {
            method: "POST",
            body: JSON.stringify({ session, number: newCard() }),
          }).then((r) => r.ok)
        )
      );
      expect(answers.filter(Boolean)).toHaveLength(1);
      await expect.poll(() => held(db!, who)).toEqual(["cohort"]);
      expect(await takenFrom(ids[1]!)).toEqual([MARCH_PROGRAM.price]);
    });
  });
