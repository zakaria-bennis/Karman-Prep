import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  formatPrice,
  GUARANTEE as G,
  MARCH_PROGRAM as MP,
  PRIVATE_PACKAGES,
  PRO_LAUNCH,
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
    const later = pricingData(new Date("2027-01-10T18:00:00Z")).tutor[0].cohorts ?? [];
    expect(open).toHaveLength(3);
    expect(open[0].award).toBe(true);
    expect(later).toHaveLength(2);
    expect(later[0].award).toBe(false);
  });

  it("names each cohort by its SAT, in the same words as before", () => {
    const open = pricingData(new Date("2026-11-13T18:00:00Z")).tutor[0].cohorts ?? [];
    expect(open.map((c) => c.sat)).toEqual(["March 6", "May 1", "June 5"]);
    // the start and close days, read from the shared cohort list, in the words the card always had
    expect(open.map((c) => c.starts)).toEqual(["January 4", "March 1", "April 5"]);
    expect(open.map((c) => c.closes)).toEqual(["December 28", "February 22", "March 29"]);
  });

  it("keeps the first cohort through its close day, until midnight Central", () => {
    const sats = (iso: string) =>
      (pricingData(new Date(iso)).tutor[0].cohorts ?? []).map((c) => c.sat);
    expect(sats("2026-12-27T18:00:00Z")).toContain("March 6"); // the day before, noon CST
    expect(sats("2026-12-29T05:30:00Z")).toContain("March 6"); // Dec 28, 23:30 CST
    expect(sats("2026-12-29T06:30:00Z")).not.toContain("March 6"); // Dec 29, 00:30 CST
    expect(sats("2027-01-05T18:00:00Z")).not.toContain("March 6"); // long closed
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

  it("crosses out the regular price through the launch's last day, Central, and not after", () => {
    const quarter = (iso: string) => pricingData(new Date(iso)).self[0].terms?.[1];
    const on = quarter("2027-03-07T05:30:00Z"); // March 6, 23:30 CST
    expect(on?.was).toBe(formatPrice(PRO_LAUNCH.regularPrice));
    expect(on?.more).toBe("Launch price until March 6.");
    const off = quarter("2027-03-07T06:30:00Z"); // March 7, 00:30 CST
    expect(off?.was).toBeUndefined();
    expect(off?.more).toBe("Cancel any time.");
    // only the 3-month term has a launch price
    const terms = pricingData(new Date("2026-12-20T18:00:00Z")).self[0].terms ?? [];
    expect(terms.filter((t) => t.was)).toHaveLength(1);
  });
});

describe("the guarantee page", () => {
  const html = renderToStaticMarkup(<GuaranteeSections />);
  const words = text(html);

  it("keeps every line of sections 51 to 56 word for word", () => {
    for (const n of [51, 52, 53, 55, 56]) expect(words).toContain(section(n).headline);
    expect(words).toContain(section(55).sides);
    expect(words).toContain(section(51).text);
    for (const [a, b] of [
      ...pairs(section(52).high),
      ...pairs(section(53).rows),
      ...pairs(section(55).points),
      ...pairs(section(56).steps),
    ]) {
      expect(words).toContain(a);
      expect(words).toContain(b);
    }
    for (const n of [53, 56]) expect(words).toContain(section(n).note);
    expect(words).toContain(section(56).proof);
    for (const x of G.proof) expect(words).toContain(x);
    expect(words).not.toMatch(/does the work|do the work/);
    for (const x of [...list(section(8)["we do"]), ...list(section(8)["you do"])]) {
      expect(words).toContain(x);
    }
    expect(words).not.toMatch(/undefined|NaN|video explanations/);
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("lists the points from offer.ts, one line per band of starting scores", () => {
    const rows = pointRows();
    expect(rows).toHaveLength(G.bands.length);
    rows.forEach(([label, cohort, priv], i) => {
      expect(cohort).toBe(`+${G.bands[i].cohort}`);
      expect(priv).toBe(`+${G.bands[i].private}`);
      expect(words).toContain(label);
    });
    expect(section(52).high).toContain(`${G.noGuaranteeFrom} or higher`);
  });
});
