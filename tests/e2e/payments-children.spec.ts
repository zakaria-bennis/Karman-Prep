// A parent of several buys Private hours from the website: the child is always asked for, and the hours reach that
// child only (2027-01-01: two packages went to a child nobody had picked).
import { expect, test } from "@playwright/test";
import {
  SIZES,
  cohortFor,
  expectNoSideScroll,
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
      for (const kid of [sofia, isabella]) {
        const { error } = await db!
          .from("parent_student_links")
          .insert({ parent_user_id: parent.id, student_user_id: kid.id });
        expect(error).toBeNull();
      }
      await signIn(context, parent, baseURL!);
      await page.goto("/checkout/start?plan=private-10");
      await expect(page.getByText("Who are the hours for?")).toBeVisible();
      await expect(page.getByText("Private hours aren't offered on this plan now")).toBeVisible();
      await expectNoSideScroll(page);
      expect(await held(db!, isabella)).toEqual([]);
      await page.getByRole("link", { name: "Choose" }).click();
      await expect(page).toHaveURL(/\/checkout\/pay\?s=/);
      await fillCard(page);
      await page.getByRole("button", { name: /^Pay \$/ }).click();
      await expect.poll(() => held(db!, isabella)).toEqual(["private-10"]);
      expect(await held(db!, sofia)).toEqual([]);
    });
  });
