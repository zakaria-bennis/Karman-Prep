import { describe, expect, it } from "vitest";
import { faqItems } from "@/components/site/company/FaqSections";
import { STUDIES, weekly } from "@/components/site/company/ResearchSections";
import { WORKS } from "@/lib/gallery/plan";
import { FREE_PLAN, MARCH_PROGRAM, TRACK_RECORD, formatPrice } from "@/lib/marketing/offer";
import { list, section } from "@/lib/marketing/site-copy";

describe("About, FAQ and Research", () => {
  it("gives the FAQ at least a dozen questions, each with an answer, in its four topics", () => {
    const qa = faqItems(new Date("2026-12-09T18:00:00Z"));
    expect(qa.length).toBeGreaterThanOrEqual(12);
    expect(new Set(qa.map(([q]) => q)).size).toBe(qa.length);
    qa.forEach(([q, a]) => {
      expect(q).toMatch(/\?$/);
      expect(a.length).toBeGreaterThan(10);
    });
    expect(list(section(71).groups)).toHaveLength(4);
    expect(qa[0][1]).toContain(formatPrice(MARCH_PROGRAM.price));
    // the price question names no month, so it holds as each cohort closes
    expect(qa[0][0]).toBe("What does the cohort cost, all in?");
    expect(qa.some(([, a]) => a.includes("{"))).toBe(false); // every slot filled
  });

  it("gives every work in the research gallery its words and a real study", () => {
    const f = section(82);
    WORKS.forEach((k) => {
      for (const part of ["short", "name", "text"])
        expect(f[`${k} ${part}`], `${k} ${part}`).toBeTruthy();
      // one full paragraph that still fits under the sculpture on a phone
      const long = f[`${k} text`].split(" ").length;
      expect(long, k).toBeGreaterThanOrEqual(70);
      expect(long, k).toBeLessThanOrEqual(95);
      expect(f[`${k} source`]).toMatch(/, \d{4}$/);
      expect(STUDIES[k]).toMatch(/^https:\/\/doi\.org\/10\./);
    });
  });

  it("ties every part of the week to a study, and every study to the week", () => {
    const week = section(84);
    const items = ["every day", "every week", "along the way"].flatMap((when) =>
      weekly(week[when])
    );
    items.forEach(({ name, what, studies }) => {
      expect(name && what).toBeTruthy();
      studies.forEach((k) => expect(WORKS).toContain(k));
    });
    expect(new Set(items.flatMap((i) => i.studies))).toEqual(new Set(WORKS));
  });

  it("states the About page's numbers from offer.ts, with their source", () => {
    expect(section(61).stat).toBe(`+${TRACK_RECORD.averageGain}`);
    expect(section(61)["stat source"]).toBe(TRACK_RECORD.sourceLabel);
    expect(section(65).text).toContain(String(FREE_PLAN.questionLimit));
  });
});
