// The country pages: every address is known to the site, no page carries another country's words, and none
// says what we could not confirm.
import { describe, expect, it } from "vitest";
import { GUIDE_PAGES, ROUTES, SITE_PAGES } from "@/components/site/routes";
import { COUNTRIES, countryAt, languagesOf, pathOf } from "./index";
import type { CountryPage, Lang } from "./types";
import { nextGoal } from "../programs";
import { SAT_TESTS } from "../sat-tests";
import { WORDS } from "./words";

const PAGES = COUNTRIES.flatMap((c) =>
  (["en", "fr"] as Lang[]).flatMap((lang) => {
    const page = c[lang];
    return page ? [{ c, lang, page, at: pathOf(c, lang) }] : [];
  })
);
const IN_FRENCH: Record<string, string> = {
  morocco: "Maroc",
  algeria: "Algérie",
  tunisia: "Tunisie",
};
const text = (page: CountryPage) => JSON.stringify(page);

describe("the country pages", () => {
  it("are all in the sitemap's list, and the list has no others", () => {
    // the admissions guides under them are checked in guides/guides.test.ts
    const guides: readonly string[] = GUIDE_PAGES;
    const listed = SITE_PAGES.filter(
      (p) => p.startsWith(`${ROUTES.satPrep}/`) && !guides.includes(p)
    );
    expect([...listed].sort()).toEqual(PAGES.map((p) => p.at).sort());
    expect(countryAt("atlantis")).toBeUndefined();
  });

  it.each(PAGES)("$at names its own country in every heading", ({ c, lang, page }) => {
    const name = lang === "fr" ? IN_FRENCH[c.slug] : c.name;
    for (const words of [page.headline, page.taking.headline, page.description])
      expect(words).toContain(name);
    const others = COUNTRIES.filter((o) => o !== c).map((o) => o.name);
    for (const o of others) expect(`${page.headline} ${page.taking.headline}`).not.toContain(o);
  });

  const rulesOf = (page: CountryPage) => [...(page.use?.list ?? []), ...page.money];

  it.each(PAGES)("$at gives a source for every rule, and scores the SAT can give", ({ page }) => {
    expect(page.money.length).toBeGreaterThan(1);
    for (const r of rulesOf(page)) expect(r.url, r.name).toMatch(/^https?:\/\//);
    for (const p of page.home?.programs ?? []) {
      expect(p.url, p.at).toMatch(/^https:\/\//);
      // a goal is always a score the SAT can give, even when a rule says 1451
      expect(nextGoal(p, 800)! % 10, p.at).toBe(0);
    }
  });

  it.each(PAGES)("$at says what is on around every test day that is still to come", ({ page }) => {
    expect(Object.keys(page.taking.clash).sort()).toEqual(SAT_TESTS.map((t) => t.day));
  });

  // the founder's own rule: the page shows what a score does, never that a student can do without one
  it.each(PAGES)("$at never argues against taking the SAT", ({ page }) => {
    expect(text(page)).not.toMatch(
      /not required|isn't required|n't need the SAT|n't need a SAT|optional|n't ask (you )?for the SAT|didn't find a university|let you choose|vous laissent choisir|aucune université|facultatif/i
    );
  });

  it.each(PAGES)("$at sells nothing and promises nothing", ({ page }) => {
    expect(text(page)).not.toMatch(
      /—|undefined|promise|guaranteed|official practice|\bPro plan\b/i
    );
  });

  it("keeps out what could not be confirmed, or is no longer true", () => {
    const all = Object.fromEntries(PAGES.map((p) => [p.at, text(p.page)]));
    // NUST takes the ACT for engineering; GIKI's page does not mention the SAT
    expect(all["/sat-prep/pakistan"]).not.toMatch(/GIKI|HEC/);
    expect(all["/sat-prep/pakistan"]).toMatch(/NUST lists the ACT/);
    // BRAC has no SAT route, and North South prints three different numbers
    expect(all["/sat-prep/bangladesh"]).not.toMatch(/BRAC|North South/);
    // an Indian citizen cannot use BITS's SAT route
    expect(all["/sat-prep/india"]).toMatch(/only for citizens of another country/);
    // IBA's result files name students: only the list of results is ever linked
    expect(all["/sat-prep/pakistan"]).not.toMatch(/acpiba/);
  });

  it("never leaves a deadline in a sentence that stays after it", () => {
    for (const { page, at } of PAGES)
      for (const r of rulesOf(page)) {
        expect(r.rule, `${at} ${r.name}`).not.toMatch(
          /\b(close|open|runs?) .*20\d\d|\b20\d\d\b.*close/
        );
        if (r.now) expect(r.now.until, r.name).toMatch(/^2027-\d\d-\d\d$/);
      }
  });

  it("points only versions of one page at each other", () => {
    expect(languagesOf(countryAt("morocco")!)).toEqual({
      en: "/sat-prep/morocco",
      fr: "/sat-prep/morocco/fr",
      "x-default": "/sat-prep/morocco",
    });
    expect(languagesOf(countryAt("kenya")!)).toBeUndefined();
  });

  it("has every shared word in French too, none left in English", () => {
    for (const key of Object.keys(WORDS.en) as (keyof typeof WORDS.en)[])
      if (typeof WORDS.en[key] === "string" && !["testDay", "questions"].includes(key))
        expect(WORDS.fr[key], key).not.toBe(WORDS.en[key]);
  });
});
