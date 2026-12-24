// The country pages: every address is known to the site, no page carries another country's words, and none
// says what we could not confirm.
import { describe, expect, it } from "vitest";
import { ROUTES, SITE_PAGES } from "@/components/site/routes";
import { COUNTRIES, countryAt, languagesOf, pathOf } from "./index";
import type { CountryPage, Lang } from "./types";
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
    const listed = SITE_PAGES.filter((p) => p.startsWith(`${ROUTES.satPrep}/`));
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

  it.each(PAGES)(
    "$at gives a source for every university, and a goal the SAT can give",
    ({ page }) => {
      expect(page.use.list.length).toBeGreaterThan(1);
      for (const u of page.use.list) {
        expect(u.url, u.name).toMatch(/^https:\/\//);
        // a number the checker measures against is one the reader can see in the rule, whole or by section
        if (u.needs) {
          expect(u.needs % 10).toBe(0);
          const said = u.rule.includes(String(u.needs)) || u.rule.includes(String(u.needs / 2));
          expect(said, `${u.name}: ${u.needs}`).toBe(true);
        }
      }
    }
  );

  it.each(PAGES)("$at sells nothing and promises nothing", ({ page }) => {
    expect(text(page)).not.toMatch(
      /—|undefined|promise|guaranteed|official practice|\bPro plan\b/i
    );
  });

  it("keeps out what could not be confirmed, or is no longer true", () => {
    const all = Object.fromEntries(PAGES.map((p) => [p.at, text(p.page)]));
    // NUST takes the ACT for engineering; BRAC has no SAT route; GIKI's page does not mention the SAT
    expect(all["/sat-prep/pakistan"]).not.toMatch(/GIKI|HEC/);
    expect(all["/sat-prep/pakistan"]).toMatch(/lists the ACT, not the SAT/);
    expect(all["/sat-prep/bangladesh"]).toMatch(/every eligible applicant takes the written test/);
    // the India pages must not tell a resident that BITS or IIIT will take the SAT
    expect(all["/sat-prep/india"]).toMatch(/only from foreign nationals and NRIs/);
    expect(all["/sat-prep/kenya"]).toMatch(/We couldn't confirm that/);
  });

  it("never leaves a deadline in a sentence that stays after it", () => {
    for (const { page, at } of PAGES)
      for (const u of page.use.list) {
        expect(u.rule, `${at} ${u.name}`).not.toMatch(
          /\b(close|open|runs?) .*20\d\d|\b20\d\d\b.*close/
        );
        if (u.now) expect(u.now.until, u.name).toMatch(/^2027-\d\d-\d\d$/);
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
