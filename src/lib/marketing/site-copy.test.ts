import { describe, expect, it } from "vitest";
import { GUARANTEE, guaranteeMax, MARCH_PROGRAM, PRIVATE_PACKAGES, formatPrice } from "./offer";
import { pairs, section, SITE, SITE_COPY } from "./site-copy";

describe("site copy", () => {
  it("follows the house copy rules", () => {
    expect(SITE_COPY).not.toMatch(/—/); // no em dashes
    expect(SITE_COPY).not.toMatch(/\$\{|undefined|NaN/); // every slot filled
    expect(SITE_COPY).not.toMatch(/^\s*\d+\.\s/m); // no numbered list markers
  });

  it("states prices and dates from offer.ts", () => {
    expect(section(71).money).toContain(
      `${formatPrice(MARCH_PROGRAM.price)}, or a ${formatPrice(MARCH_PROGRAM.depositAmount)} deposit and three payments of ${formatPrice(MARCH_PROGRAM.installments.amount)}.`
    );
    // the Program page's start and "later" lines are filled per visit from the open cohorts (program/page.test.tsx)
    expect(section(21).starts).toBe("Classes start {start}.");
    expect(section(51).headline).toBe(section(10).headline); // the home page and the guarantee page agree
    expect(section(51).headline).toContain(`Up to +${guaranteeMax("private")} points`);
    expect(section(8).promise).toBe(`Up to +${guaranteeMax("cohort")} points`);
    expect(section(33)["large package"]).toContain(formatPrice(PRIVATE_PACKAGES[1].price));
  });

  it("states the tiered guarantee the same way everywhere", () => {
    // the page lists every band from offer.ts (deal.test.tsx); here, the point where the points stop
    expect(pairs(section(52).high)[0][0]).toBe(`${GUARANTEE.noGuaranteeFrom} or higher`);
    expect(section(8)["promise note"]).toContain(
      `From ${GUARANTEE.noGuaranteeFrom} we guarantee a higher score`
    );
    // nothing of the flat "+100, or +50 from 1400" guarantee is left
    expect(SITE_COPY).not.toMatch(/\+100 points, or \+50|from 1400\b|under 1400/);
  });

  it("says what canceling and moving a Private session costs, early and late", () => {
    const { points } = section(32);
    expect(points).toContain(
      "With 24 hours' notice, your student can cancel and get the time back"
    );
    expect(points).toContain("move up to three sessions a month");
    expect(points).toContain("one change is free for the whole package");
  });

  it("adds the deposit and installments up to the cohort price", () => {
    const { depositAmount, installments, price } = MARCH_PROGRAM;
    expect(depositAmount + installments.count * installments.amount).toBe(price);
  });

  it("names the founder's plan ladder and nothing older", () => {
    expect(SITE["pricing pro button"]).toBe("Start Pro");
    expect(SITE_COPY).not.toMatch(
      /Self-paced|self-paced|\$29\b|\$49\b|or a 1450|1,295|1,950|3,600|\$195/
    );
    expect(section(33)["small package"]).toContain(formatPrice(PRIVATE_PACKAGES[0].price));
    // both packages end on their guarantee, said in the same shape
    expect(section(33)["small guarantee"]).toMatch(
      new RegExp(`^Up to \\+${guaranteeMax("cohort")} points, or money back or \\d+ free sessions$`)
    );
    expect(section(33)["large guarantee"]).toMatch(
      new RegExp(
        `^Up to \\+${guaranteeMax("private")} points, or money back or \\d+ free sessions$`
      )
    );
  });

  it("puts every tutoring result next to where it came from", () => {
    expect(section(63).proof).toMatch(/Karman 1:1 tutoring, median 16 weeks/);
  });

  it("reads sections, the site block and pairs", () => {
    expect(SITE.logo).toBe("Karman");
    expect(pairs(section(8).outcomes)).toHaveLength(3);
    expect(section(999)).toEqual({});
  });

  it("offers messages to the tutor in the portal, and never texting (founder, 2026-12-30)", () => {
    for (const points of [section(35).points, section(33)["small bullets"]])
      expect(points).toContain("Directly message your tutor anytime");
    expect(SITE_COPY).not.toMatch(/iMessage|WhatsApp|text (your|the|their|a) tutor|texting/i);
  });
});
