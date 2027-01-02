// A parent of several buys Private hours from the website: the child is always asked for, and the hours reach that
// child only (2027-01-01: two packages went to a child nobody had picked).
import { expect, test } from "@playwright/test";
import { FIRST_COHORT, MARCH_PROGRAM, PRIVATE_PACKAGES, formatPrice } from "@/lib/marketing/offer";
import { openPrograms } from "@/lib/reserve/programs";
import {
  SIZES,
  cohortFor,
  expectNoSideScroll,
  follow,
  fillCard,
  held,
  person,
  signIn,
  testDatabase,
} from "./support/payments";

const db = testDatabase();
test.skip(!db, "needs the local test database");

for (const [size, look] of Object.entries(SIZES))
  test.describe(size, () => {
    test.use(look);

    test("hours bought from Pricing reach the child the parent picks", async ({
      page,
      context,
      baseURL,
    }) => {
      const parent = await person(db!, "Carmen", "parent");
      const [sofia, isabella] = [await person(db!, "Sofia"), await person(db!, "Isabella")];
      // in a Cohort class, so she can't have Private hours: only one child is left to choose
      await cohortFor(db!, sofia);
      for (const kid of [sofia, isabella]) await follow(db!, parent, kid);
      await signIn(context, parent, baseURL!);
      await page.goto("/checkout/start?plan=private-10");
      await expect(page.getByText("Who are the hours for?")).toBeVisible();
      await expect(page.getByText("Private hours aren't offered with the Cohort.")).toBeVisible();
      await expectNoSideScroll(page);
      expect(await held(db!, isabella)).toEqual([]);
      await page.getByRole("link", { name: "Choose" }).click();
      await expect(page).toHaveURL(/\/checkout\/pay\?s=/);
      await fillCard(page);
      await page.getByRole("button", { name: /^Pay \$/ }).click();
      await expect.poll(() => held(db!, isabella)).toEqual(["private-10"]);
      expect(await held(db!, sofia)).toEqual([]);
    });

    test("while another child's page is on its way, nobody's numbers stand under the new name", async ({
      page,
      context,
      baseURL,
    }) => {
      const parent = await person(db!, "Dora", "parent");
      const [ada, ben] = [await person(db!, "Ada"), await person(db!, "Ben")];
      for (const kid of [ada, ben]) await follow(db!, parent, kid);
      await signIn(context, parent, baseURL!);
      await page.goto(`/dashboard/parent?child=${ada.id}`);
      await expect(page.getByText(/^Ada.s week$/)).toBeVisible();
      // a slow connection: the answer is held until the page has been looked at
      let answer = () => {};
      const held = new Promise<void>((done) => (answer = done));
      await page.route(new RegExp(`child=${ben.id}`), async (route) => {
        await held;
        await route.continue();
      });
      await page.getByRole("tab", { name: "Ben" }).click();
      await expect(page.getByText("Opening Ben")).toBeVisible();
      await expect(page.getByText(/^Ada.s week$/)).toHaveCount(0);
      await expectNoSideScroll(page);
      answer();
      await expect(page.getByText(/^Ben.s week$/)).toBeVisible();
      await expect(page.getByText("Opening Ben")).toHaveCount(0);
    });

    test("a second Cohort seat for the same child is never sold", async ({
      page,
      context,
      baseURL,
    }) => {
      const parent = await person(db!, "Grace", "parent");
      // one seat paid, and a second one begun for the same first name, typed another way
      const seat = (student_first_name: string, status: string) => ({
        ...{ filled_by: "parent", parent_email: "grace@karman.local", parent_name: "Grace" },
        ...{ parent_phone: "+15125550143" },
        ...{ student_first_name, status, program_id: FIRST_COHORT.id, payment_option: "full" },
        ...{ paid_at: status === "paid" ? new Date().toISOString() : null },
        details: { buyer: parent.clerkId },
      });
      const { data, error } = await db!
        .from("seat_reservations")
        .insert([seat("Mid", "paid"), seat(" mid", "started")])
        .select("id, student_first_name");
      expect(error).toBeNull();
      await signIn(context, parent, baseURL!);
      // Reserve opens where the unpaid one was left: how to pay. Pressed again until the page is listening
      const choose = (then: () => Promise<void>) =>
        expect(async () => {
          if (!page.url().includes("/pay"))
            await page.getByRole("radio").last().dispatchEvent("click", {}, { timeout: 2_000 });
          await then();
        }).toPass({ timeout: 30_000 });
      await page.goto("/reserve");
      await choose(() =>
        expect(
          page.getByText(/already has a Cohort seat, so there's nothing to pay here/)
        ).toBeVisible({
          timeout: 4_000,
        })
      );
      await expect(page).toHaveURL(/\/reserve$/);
      await expectNoSideScroll(page);
      // nor Private hours, which can't be used beside the seat, though the child hasn't opened it yet
      await follow(db!, parent, await person(db!, "Mid"));
      await page.goto(`/checkout/start?plan=${PRIVATE_PACKAGES[0].id}`);
      await expect(
        page.getByText("Private hours aren't offered with the Cohort.").first()
      ).toBeVisible();
      await page.goto("/reserve");
      const begun = data!.find((r) => r.student_first_name === " mid")!.id;
      // the letter the card asks for is another student (2027-01-01: refused again with the same card)
      await db!.from("seat_reservations").update({ student_first_name: "Mid B" }).eq("id", begun);
      await page.reload();
      await choose(() => expect(page).toHaveURL(/\/reserve\/pay/, { timeout: 8_000 }));
      await page.goto("/reserve");
      // another child's seat is sold as before
      await db!.from("seat_reservations").update({ student_first_name: "Leo" }).eq("id", begun);
      await page.reload();
      // and the deposit can be taken from a keyboard: the arrow picks it, Enter goes on (2027-01-01: it did nothing)
      await expect(async () => {
        if (!page.url().includes("/pay")) {
          await page.getByRole("radio").first().focus({ timeout: 2_000 });
          await page.keyboard.press("ArrowDown");
          await expect(page.getByRole("radio").last()).toBeChecked({ timeout: 1_000 });
          await page.keyboard.press("Enter");
        }
        await expect(page).toHaveURL(/\/reserve\/pay/, { timeout: 8_000 });
      }).toPass({ timeout: 30_000 });
      await expect(
        page.getByRole("button", { name: `Pay ${formatPrice(MARCH_PROGRAM.depositAmount)}` })
      ).toBeVisible();
    });

    // the Pricing card's SAT came back in the address, and a family could pay for another class (2027-01-01)
    test("Back from the payment page keeps the class picked in the form", async ({
      page,
      context,
      baseURL,
    }) => {
      const parent = await person(db!, "Peter", "parent");
      const [pricing, picked] = openPrograms(new Date());
      const { error } = await db!.from("seat_reservations").insert({
        ...{ filled_by: "parent", parent_email: "peter@karman.local", parent_name: "Peter" },
        ...{ parent_phone: "+15125550144", student_first_name: "Tom", status: "started" },
        ...{ program_id: pricing.id, details: { buyer: parent.clerkId } },
      });
      expect(error).toBeNull();
      await signIn(context, parent, baseURL!);
      await page.goto(`/reserve?sat=${pricing.id}`);
      const chosen = page.getByText(`The ${picked.sat} SAT. Classes start`);
      await expect(async () => {
        if (!(await chosen.isVisible())) {
          const change = page
            .getByRole("paragraph")
            .filter({ hasText: "Classes start" })
            .getByRole("button", { name: "Change" });
          if (await change.isVisible()) await change.click({ timeout: 2_000 });
          const sat = page.getByRole("radio", { name: picked.month, exact: true });
          await sat.dispatchEvent("click", {}, { timeout: 2_000 });
        }
        await expect(chosen).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 30_000 });
      await page.getByRole("radio").first().dispatchEvent("click");
      await expect(page).toHaveURL(/\/reserve\/pay/);
      await expect(page.getByText(`for the ${picked.sat} SAT`).first()).toBeVisible();
      await page.goBack();
      await expect(chosen).toBeVisible();
      await expectNoSideScroll(page);
    });
  });

// 200% text on a laptop: the box grew over the conversation until nothing of it could be read (2027-01-01)
test("the chat can still be read at 200% while three lines are typed", async ({
  page,
  context,
  baseURL,
}) => {
  await page.setViewportSize({ width: 640, height: 400 });
  const parent = await person(db!, "Noor", "parent");
  const kid = await person(db!, "Sami");
  await follow(db!, parent, kid);
  const { error } = await db!
    .from("plan_grants")
    .insert({ user_id: kid.clerkId, plan_id: "pro", source: "admin", source_ref: kid.clerkId });
  expect(error).toBeNull();
  await signIn(context, parent, baseURL!);
  await page.goto("/dashboard/parent?page=chat");
  const box = page.getByRole("textbox");
  await box.fill("Which card is charged for the second child?");
  await page.getByRole("button", { name: "Send" }).click();
  const said = page.getByText("Which card is charged for the second child?");
  await expect(said).toBeVisible();
  await box.fill("One line of a long question. ".repeat(12));
  await expect(said).toBeInViewport({ ratio: 1 });
  await expect(box).toBeInViewport({ ratio: 1 });
  await expectNoSideScroll(page);
});
