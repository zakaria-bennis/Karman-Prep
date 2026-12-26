// The country pages: every address is known to the site, no page carries another country's words, and none
// says what we could not confirm.
import { describe, expect, it } from "vitest";
import { GUIDE_PAGES, ROUTES, SITE_PAGES } from "@/components/site/routes";
import { COUNTRIES, countryAt, languagesOf, otherLangOf, pathOf } from "./index";
import { LANGUAGES, OTHER_LANGS, type Lang } from "./languages";
import type { CountryPage } from "./types";
import { ALABAMA, MISSISSIPPI, nextGoal, PROGRAMS } from "../programs";
import { SAT_TESTS } from "../sat-tests";
import { WORDS } from "./words";

const PAGES = COUNTRIES.flatMap((c) =>
  (Object.keys(LANGUAGES) as Lang[]).flatMap((lang) => {
    const page = c[lang];
    return page ? [{ c, lang, page, at: pathOf(c, lang) }] : [];
  })
);
/** The country's name in its other language. */
const ITS_NAME: Record<string, string> = {
  india: "भारत",
  pakistan: "پاکستان",
  bangladesh: "বাংলাদেশ",
  egypt: "مصر",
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
    const name = lang === "en" ? c.name : ITS_NAME[c.slug];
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

  // the founder's own rule (2026-12-25): points only ever move in tens, in every language
  it.each(PAGES)("$at counts every gap to the goal, so in tens", ({ lang, page }) => {
    const programs = [...(page.home?.programs ?? []), ...Object.values(PROGRAMS).flat()];
    for (const p of programs)
      for (const score of [900, 1200, 1450, 1550]) {
        const goal = nextGoal(p, score);
        if (!goal) continue;
        expect((goal - score) % 10, `${p.at} ${score}`).toBe(0);
        expect(WORDS[lang].aim(p, score), `${p.at} ${score}`).toMatch(
          new RegExp(`(^|\\D)${goal - score}(\\D|$)`)
        );
      }
    for (const { tiers } of [ALABAMA, MISSISSIPPI])
      for (const [from] of tiers) expect(from % 10).toBe(0);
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

  // the founder's own rule, 2026-12-25: every country but Kenya, where school is in English
  it("are each in a second language, but Kenya's", () => {
    expect(COUNTRIES.filter((c) => !otherLangOf(c)).map((c) => c.slug)).toEqual(["kenya"]);
  });

  it.each(PAGES.filter((p) => p.lang !== "en"))(
    "$at holds the English page's facts: links, days, scores and numbers",
    ({ c, lang, page }) => {
      const facts = (p: CountryPage) => ({
        rules: rulesOf(p).map((r) => [r.url, r.now?.until]),
        programs: p.home?.programs.map((x) => [x.url, x.range, x.least, x.cut, x.average]),
        school: p.school.items.length,
        until: p.taking.best.until,
        cities: p.taking.cities.length,
        questions: p.questions.length,
        help: p.help.link[1],
      });
      expect(facts(page)).toEqual(facts(c.en));
      // 9,000 and 9 000 are one number, and 2025-26 and 2025-2026 one year
      const numbers = (s: string) =>
        (
          s
            .replace(/(\d)[,\u00a0](?=\d{3}(?!\d))/g, "$1")
            .replace(/-20(?=\d\d\b)/g, "-")
            .match(/\d+/g) ?? []
        )
          .sort()
          .join();
      const said = (p: CountryPage) => [
        ...rulesOf(p).flatMap((r) => [`${r.name} ${r.rule}`, r.now?.text ?? ""]),
        ...(p.home?.programs.map((x) => x.note ?? "") ?? []),
        ...p.school.items.map((i) => i.join(" ")),
        ...Object.keys(p.taking.clash).map((d) => p.taking.clash[d]),
        p.home?.how ?? "",
        p.taking.best.text,
        p.taking.centers,
        p.taking.pay,
        p.taking.id,
        // Morocco's French page asks whether Karman is in French, in place of one of the English ones
        ...(lang === "fr" ? [] : p.questions.map((q) => q.join(" "))),
        p.help.text,
      ];
      const en = said(c.en);
      expect(
        said(page).flatMap((s, i) => (numbers(s) === numbers(en[i]) ? [] : [s, en[i]]))
      ).toEqual([]);
    }
  );

  it.each(OTHER_LANGS)("has every shared word in %s too, none left in English", (lang) => {
    for (const key of Object.keys(WORDS.en) as (keyof typeof WORDS.en)[])
      if (
        typeof WORDS.en[key] === "string" &&
        !["testDay", "comma", ...(lang === "fr" ? ["questions"] : [])].includes(key)
      )
        expect(WORDS[lang][key], key).not.toBe(WORDS.en[key]);
  });
});
