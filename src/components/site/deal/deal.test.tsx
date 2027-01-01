import { renderToStaticMarkup } from "react-dom/server";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { describe, expect, it } from "vitest";
import {
  formatPrice,
  GUARANTEE as G,
  MARCH_PROGRAM as MP,
  PRIVATE_PACKAGES,
  PRO_PLAN,
} from "@/lib/marketing/offer";
import { list, pairs, section } from "@/lib/marketing/site-copy";
import GuaranteeSections, { pointRows } from "./GuaranteeSections";
import { pricingData } from "./pricing-data";
import PricingPage from "./PricingPage";

const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");

describe("the pricing page", () => {
  const html = renderToStaticMarkup(
    <PricingPage {...pricingData(new Date("2026-11-13T18:00:00Z"))} />
  );
  const words = text(html);

  it("opens on the tutor side with the cohort first, and nothing undefined", () => {
    expect(html).toContain('class="pg-hero pz"');
    expect(html.indexOf('data-plan="cohort"')).toBeLessThan(html.indexOf('data-plan="private-10"'));
    expect(words).not.toMatch(/undefined|NaN/);
  });

  it("keeps the prices from offer.ts", () => {
    expect(words).toContain(formatPrice(MP.price));
    for (const p of PRIVATE_PACKAGES) expect(words).toContain(formatPrice(p.price));
  });

  it("offers a cohort only while its enrollment is open", () => {
    const open = pricingData(new Date("2026-11-13T18:00:00Z")).tutor[0].cohorts ?? [];
    const later = pricingData(new Date("2027-02-25T18:00:00Z")).tutor[0].cohorts ?? [];
    expect(open).toHaveLength(3);
    // the scholarship goes with the class of March 1 (founder, 2026-12-27)
    expect(open.map((c) => c.award)).toEqual([true, false, false]);
    expect(JSON.stringify(pricingData(new Date("2026-12-27T18:00:00Z")))).not.toMatch(/January/);
    expect(later.map((c) => c.sat)).toEqual(["June 5", "August 28", "September 18"]);
    expect(later[0].award).toBe(false);
    // once that class closes, the badge leaves no empty place
    expect(pricingData(new Date("2027-02-25T18:00:00Z")).tutor[0].award).toBeUndefined();
  });

  it("names each cohort by its SAT, in the same words as before", () => {
    const open = pricingData(new Date("2026-11-13T18:00:00Z")).tutor[0].cohorts ?? [];
    expect(open.map((c) => c.sat)).toEqual(["May 1", "June 5", "August 28"]);
    // the start and close days, read from the shared cohort list, in the words the card always had
    expect(open.map((c) => c.starts)).toEqual(["March 1", "April 5", "June 28"]);
    expect(open.map((c) => c.closes)).toEqual(["February 22", "March 29", "June 21"]);
  });

  it("says registration is closed, with a call to book, once no published SAT has a class left", () => {
    const [cohort] = pricingData(new Date("2028-03-28T05:30:00Z")).tutor;
    expect(cohort).toMatchObject({
      closed: RESERVE.closed.headline,
      cta: "Book a call",
      href: "/call",
    });
    expect(cohort.cohorts).toBeUndefined();
    expect(pricingData(new Date("2028-03-28T04:30:00Z")).tutor[0].closed).toBeUndefined();
  });

  it("keeps the first cohort through its close day, until midnight Central", () => {
    const sats = (iso: string) =>
      (pricingData(new Date(iso)).tutor[0].cohorts ?? []).map((c) => c.sat);
    expect(sats("2027-02-23T05:30:00Z")).toContain("May 1"); // Feb 22, 23:30 CST
    expect(sats("2027-02-23T06:30:00Z")).not.toContain("May 1"); // Feb 23, 00:30 CST
  });

  it("prices Pro by the month on every term, with what is billed under it", () => {
    const [pro, ...rest] = pricingData(new Date("2026-12-20T18:00:00Z")).self;
    expect(rest).toHaveLength(0);
    const [month, quarter, year] = pro.terms ?? [];
    expect(year.price).toBe(formatPrice(Math.round(PRO_PLAN.year / 12)));
    expect(year.note).toContain(formatPrice(PRO_PLAN.year));
    expect(year.tag).toBe("Best value");
    expect(year.href).toBe("/checkout/start?plan=pro&term=year");
    expect(quarter.price).toBe(formatPrice(Math.round(PRO_PLAN.threeMonths / 3)));
    expect(quarter.note).toContain(formatPrice(PRO_PLAN.threeMonths));
    expect(month.price).toBe(formatPrice(PRO_PLAN.monthly));
    expect(month.tag).toBeUndefined();
    expect(pro.href).toBe(quarter.href);
  });

  it("crosses out what the same months cost paid by the month, on the two longer terms", () => {
    const [month, quarter, year] =
      pricingData(new Date("2026-12-20T18:00:00Z")).self[0].terms ?? [];
    expect(month.byMonth).toBeUndefined();
    expect(quarter.byMonth?.price).toBe(formatPrice(PRO_PLAN.monthly * 3));
    expect(year.byMonth?.price).toBe(formatPrice(PRO_PLAN.monthly * 12));
    expect([quarter.byMonth?.price, year.byMonth?.price]).toEqual(["$297", "$1,188"]);
    for (const t of [quarter, year]) {
      expect(t.byMonth?.said).toContain(t.byMonth?.price);
      expect(t.note).toContain(t.total);
    }
  });

  it("says of the 3-month term what it says of the monthly one, with no end date on the price", () => {
    const [month, quarter] = pricingData(new Date("2026-12-29T18:00:00Z")).self[0].terms ?? [];
    expect(quarter.more).toBe("Cancel any time.");
    expect(quarter.more).toBe(month.more);
  });
});

describe("the guarantee page", () => {
  const html = renderToStaticMarkup(<GuaranteeSections />);
  const words = text(html);

  it("shows every line of its sections word for word", () => {
    const said = [
      section(51).headline,
      section(51).text,
      section(53).headline,
      section(53).note,
      section(53).beside,
      section(55).sides,
      section(55).headline,
      section(55).text,
      section(56).headline,
      section(56).note,
      section(56).proof,
      ...list(section(55).message),
      // the page opens on Private 20; the Cohort's and Pro's words are pressed for in guarantee/pro-choice.test.tsx
      ...list(section(55)["private we do"]),
      ...list(section(55)["private you do"]),
      ...G.proof,
      ...[section(52).high, section(53).rows, section(55).points, section(56)["private steps"]]
        .flatMap(pairs)
        .flatMap(([a, b]) => [a, ...b.split(" = ")]),
    ];
    for (const line of said) expect(words).toContain(line);
    expect(words).not.toMatch(/undefined|NaN|video explanations|promise/i);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("lists the points of all three plans from offer.ts, one line per band of starting scores", () => {
    const rows = pointRows();
    expect(rows).toHaveLength(G.bands.length);
    rows.forEach(({ from, points }, i) => {
      expect(points.slice(0, 2)).toEqual([`+${G.bands[i].cohort}`, `+${G.bands[i].private}`]);
      expect(words).toContain(from);
    });
    // Pro's own two bands, then nothing
    expect(rows.map((r) => r.points[2])).toEqual(["+100", "+50", "+50", null]);
    expect(section(52).high).toContain(`${G.noGuaranteeFrom} or higher`);
  });

  it("gives Pro a free month and never money back", () => {
    const pro = [section(51)["pro text"], section(53).beside, section(53)["pro row"]];
    for (const line of pro) {
      expect(line).toMatch(/one free month/i);
      expect(line).not.toMatch(/money|refund/i);
    }
  });

  it("names everything a private student does, as the Terms do", () => {
    // offer.ts, GUARANTEE.private.requirements: sessions, tests, practice, the SAT
    expect(G.private.requirements).toHaveLength(4);
    for (const said of [section(56)["private steps"], section(55)["private you do"]]) {
      expect(said).toMatch(/attends? every (one-on-one )?session/i);
      expect(said).toMatch(/full-length practice test each week/);
      expect(said).toContain(`${G.practicePct}% of the weekly practice`);
      expect(said).toContain(`within ${G.private.satWithinDays} days of the last session`);
    }
  });

  it("gives every plan five steps, each with a picture", () => {
    for (const plan of ["cohort steps", "private steps", "pro steps"])
      expect(pairs(section(56)[plan])).toHaveLength(5);
    expect(html.match(/class="gw-people"/g)).toHaveLength(5);
  });

  it("says that every class counts from the first, wherever the sixteen are named in a sentence", () => {
    const first = "Every class counts, starting with the first.";
    expect(section(24).grace).toContain(first);
    // the rule stands in the Terms and the portal; the public pages do not carry it (founder, 2026-12-31)
    expect(section(24).grace).not.toContain("ends the guarantee");
    expect(section(56)["cohort steps"]).toContain(first);
    expect(G.requirements[0]).toContain(first);
  });

  it("lets only the Cohort make up a class and take a test late", () => {
    const late = /up to a week late/;
    expect(G.lateTestsAllowed).toBe(1);
    expect(section(24).grace).toMatch(late);
    expect(section(56)["cohort steps"]).toMatch(late);
    for (const other of [section(56)["private steps"], section(56)["pro steps"]])
      expect(other).not.toMatch(late);
    // the page opens on Private 20, which has no such room
    expect(words).not.toMatch(late);
  });

  it("puts no period after a title and asks for a plan only at the end", () => {
    for (const n of [51, 53, 55, 56]) expect(section(n).headline).not.toMatch(/\.$/);
    expect(html.indexOf('class="btn')).toBeGreaterThan(html.indexOf('id="claim"'));
  });
});
