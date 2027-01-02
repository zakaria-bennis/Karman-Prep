// From the start where there is no points target, a score that does not rise brings one month of Pro (founder,
// 2027-01-01, in place of three). Every sentence is built from that number, and reads right with one.
import { expect, it } from "vitest";
import { SITE_COPY } from "@/lib/marketing/site-copy";
import { guaranteeByPlan } from "@/lib/site-ask/model";
import { CLAIM_WORDS, HIGHER, choseLine, givesFor } from "./claim-words";

const claim = { remedy: "pro-months", result: "higher", plan: "cohort" } as const;

it("says one month of Pro in the portals and the email", () => {
  expect(HIGHER).toBe(
    "From a start of 1460 we guarantee a higher score, or one month of Pro free."
  );
  expect(CLAIM_WORDS.owed.higher).toBe(
    "Your score did not go up, so you get one month of Pro free. Send your claim."
  );
  expect(givesFor(claim)).toBe("You get one month of Pro free.");
  expect(givesFor(claim, "2027-03-21")).toBe(
    "You get one free month of Pro on us, from March 21, 2027."
  );
});

it("says the same on the site, to the site's assistant and to an admin, and three nowhere", () => {
  const admin = choseLine("pro-months", { ...claim, owesMonths: false });
  for (const text of [SITE_COPY, guaranteeByPlan(), admin]) {
    expect(text).toContain("one month of Pro");
    expect(text).not.toMatch(/\b(?:one|1) months|\b(?:three|3) (?:free )?months of Pro/i);
  }
});
