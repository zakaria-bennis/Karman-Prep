// The country pages: every address is known to the site, no page carries another country's words, and none
// says what we could not confirm.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GUIDE_PAGES, HELD_PAGES, ROUTES, SITE_PAGES } from "@/components/site/routes";
import { llmsText } from "@/lib/marketing/llms";
import { PUBLIC_SITEMAP_PATHS } from "@/lib/marketing/public-pages";
import { BUILT_COUNTRIES, COUNTRIES, countryAt, languagesOf, otherLangOf, pathOf } from "./index";
import { LANGUAGES, OTHER_LANGS, type Lang } from "./languages";
import type { CountryPage } from "./types";
import { ALABAMA, MISSISSIPPI, nextGoal, PROGRAMS } from "../programs";
import { SAT_TESTS } from "../sat-tests";
import { WORDS } from "./words";

/** Every page that is built, the ones that wait for the founder's yes too: they are held to the same rules. */
const PAGES = BUILT_COUNTRIES.flatMap((c) =>
  (Object.keys(LANGUAGES) as Lang[]).flatMap((lang) => {
    const page = c[lang];
    return page ? [{ c, lang, page, at: pathOf(c, lang) }] : [];
  })
);
const HELD = BUILT_COUNTRIES.filter((c) => !COUNTRIES.includes(c));
afterEach(() => vi.unstubAllEnvs());
/** The country's name in its other language. */
const ITS_NAME: Record<string, string> = {
  india: "भारत",
  pakistan: "پاکستان",
  bangladesh: "বাংলাদেশ",
  egypt: "مصر",
  morocco: "Maroc",
  algeria: "Algérie",
  tunisia: "Tunisie",
  italy: "Italia",
  vietnam: "Việt Nam",
  turkey: "Türkiye",
};
const text = (page: CountryPage) => JSON.stringify(page);

describe("the country pages", () => {
  it("are all in the sitemap's list, and the list has no others", () => {
    // the admissions guides under them are checked in guides/guides.test.ts
    const guides: readonly string[] = GUIDE_PAGES;
    const listed = SITE_PAGES.filter(
      (p) => p.startsWith(`${ROUTES.satPrep}/`) && !guides.includes(p)
    );
    const open = PAGES.filter((p) => COUNTRIES.includes(p.c));
    expect([...listed].sort()).toEqual(open.map((p) => p.at).sort());
    expect(countryAt("atlantis")).toBeUndefined();
  });

  // Italy, Vietnam, the United Kingdom and Turkey, since 2026-12-27: built, and not yet seen by the founder
  it("a country that waits for a yes is on no list, and its address is not found", () => {
    expect(HELD.map((c) => c.slug)).toEqual(["italy", "vietnam", "united-kingdom", "turkey"]);
    const held = PAGES.filter((p) => HELD.includes(p.c));
    // every address it has is named, so none of its languages slips through
    expect(HELD_PAGES.filter((at) => at.startsWith(`${ROUTES.satPrep}/`)).sort()).toEqual(
      held.map((p) => p.at).sort()
    );
    const llms = llmsText(new Date("2026-12-27"));
    for (const { c, at } of held) {
      expect(SITE_PAGES as readonly string[]).not.toContain(at);
      expect(PUBLIC_SITEMAP_PATHS as readonly string[]).not.toContain(at);
      expect(llms).not.toContain(`${at}\n`);
      expect(llms).not.toContain(`${at})`);
      expect(llms).not.toContain(c.name);
      expect(countryAt(c.slug), "on the live site and in a preview of it").toBeUndefined();
    }
    // the two routes that draw every country page ask countryAt, and answer notFound() when it has none
    const route = readFileSync("src/components/site/search/country-route.tsx", "utf8");
    expect(route).toMatch(
      /const country = countryAt\(.*\);\s+if \(.*!country\?\.\[lang\]\) notFound\(\);/
    );
    // on the computer it is built on, it opens, so that it can be looked at
    vi.stubEnv("NODE_ENV", "development");
    for (const c of HELD) expect(countryAt(c.slug)).toBe(c);
  });

  it.each(PAGES)("$at names its own country in every heading", ({ c, lang, page }) => {
    const name = lang === "en" ? c.name : ITS_NAME[c.slug];
    for (const words of [page.headline, page.taking.headline, page.description])
      expect(words).toContain(name);
    const others = COUNTRIES.filter((o) => o !== c).map((o) => o.name);
    for (const o of others) expect(`${page.headline} ${page.taking.headline}`).not.toContain(o);
  });

  const rulesOf = (page: CountryPage) => [...(page.use?.list ?? []), ...page.money];

  it.each(PAGES)(
    "$at gives a source for every rule, and scores the SAT can give",
    ({ c, page }) => {
      // Italy has one scholarship set by SAT score and Vietnam none; the United Kingdom has the Sutton Trust's free
      // program and no award set by a score. No other official page was found (their research files), and the page
      // then shows fewer rather than one nobody confirmed
      const found: Record<string, number> = { italy: 1, vietnam: 0, "united-kingdom": 1 };
      if (c.slug in found) expect(page.money).toHaveLength(found[c.slug]);
      else expect(page.money.length).toBeGreaterThan(1);
      for (const r of rulesOf(page)) expect(r.url, r.name).toMatch(/^https?:\/\//);
      for (const p of page.home?.programs ?? []) {
        expect(p.url, p.at).toMatch(/^https:\/\//);
        // a goal is always a score the SAT can give, even when a rule says 1451
        expect(nextGoal(p, 800)! % 10, p.at).toBe(0);
      }
    }
  );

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
    // a minimum is a floor, and one set by section says so beside its total
    for (const at of ["/sat-prep/italy", "/sat-prep/vietnam"])
      expect(all[at]).toMatch(/It is a floor, not/);
    const italy = BUILT_COUNTRIES.find((c) => c.slug === "italy")!;
    for (const p of italy.en.home!.programs.filter((x) => /Torino|Cattolica/.test(x.at)))
      expect(`${p.name} ${p.note}`).toMatch(/in each section.*lowest total that can meet it/);
    // Politecnico di Milano's 30 and 75 are on its own scale of 100: never a SAT score
    expect(all["/sat-prep/italy"]).toMatch(/Those are TOL points, not SAT points/);
    // the Maturità's date is from news reports of the ordinance: the ministry's pages refuse to be read
    expect(all["/sat-prep/italy"]).toMatch(/Maturità, expected on June 16/);
    // their pages say nothing of the SAT, and HUST's 96% is a prep company's figure
    expect(all["/sat-prep/vietnam"]).not.toMatch(/VinUni|Fulbright|96%/);
    // FTU and VNU-IS had printed nothing for 2027, so their numbers carry 2026
    expect(all["/sat-prep/vietnam"]).toMatch(/Foreign Trade University, 2026 entry/);
    expect(all["/sat-prep/vietnam"]).toMatch(/graduation exam, expected on June 11 and 12/);
  });

  // Turkey's SAT route is the international one. A Turkish citizen schooled in Turkey enters by YKS, and no line
  // may let a minimum look like that student's door (docs/search/turkey.md, "Publish with care")
  it("says whose the SAT route into a Turkish university is, wherever a minimum stands", () => {
    const turkey = BUILT_COUNTRIES.find((c) => c.slug === "turkey")!;
    const { who, home, use, questions } = turkey.en;
    // the page asks first, and the Turkish citizen at a Turkish high school is sent to YKS and to the lists abroad
    expect(who!.choices[0].label).toBe("Turkish citizen, high school in Turkey");
    expect(who!.choices[0].answer).toMatch(/admit you through YKS/);
    expect(who!.choices.map((c) => c.opens)).toEqual(["abroad", "home", "home", "home"]);
    for (const lang of ["en", "tr"] as const)
      expect(turkey[lang]!.who!.choices.map((c) => c.opens)).toEqual(
        who!.choices.map((c) => c.opens)
      );
    expect(home!.how).toMatch(/^This list is for the international route only/);
    expect(home!.how).toMatch(/It is a floor, not/);
    expect(home!.how).toMatch(/enters these universities by YKS/);
    for (const p of home!.programs)
      expect(p.note, p.at).toMatch(/^On the international route only\./);
    expect(use!.headline).toMatch(/international route/);
    expect(use!.ask).toMatch(/enters these universities by YKS/);
    expect(questions[0][1]).toMatch(/^No\. Turkish universities admit you through YKS/);
    // Koç's and METU's lists are the ones their pages showed, and both are from 2024: each row carries the year
    for (const p of home!.programs.filter((x) => /Koç|METU/.test(x.at)))
      expect(p.name, p.at).toMatch(/\(2024 list\)$/);
    expect(turkey.tr!.home!.how).toMatch(/yurt dışından öğrenci kabulü/);
    expect(turkey.tr!.home!.how).toMatch(/taban puan gibi son yerleşen öğrencinin puanı değildir/);
    // YKS's own facts are ÖSYM's for 2026 and its dates for 2027; no cutoff, average or scholarship score is given
    expect(text(turkey.en)).not.toMatch(/cutoff|average of|scores? of \d{4} pays/i);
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

  // the founder's own rule, 2026-12-25: every country but Kenya, where school is in English. So it is in the
  // United Kingdom.
  it("are each in a second language, where school is not in English", () => {
    expect(BUILT_COUNTRIES.filter((c) => !otherLangOf(c)).map((c) => c.slug)).toEqual([
      "kenya",
      "united-kingdom",
    ]);
    expect(languagesOf(BUILT_COUNTRIES.find((c) => c.slug === "united-kingdom")!)).toBeUndefined();
  });

  // The United Kingdom's page (2026-12-27). Its scores are for one kind of applicant, and each counts only beside
  // AP exams: the page has to say both wherever a number stands.
  describe("the United Kingdom", () => {
    const uk = BUILT_COUNTRIES.find((c) => c.slug === "united-kingdom")!.en;
    const plan = uk.plan!;
    const days = SAT_TESTS.map((t) => t.day);

    it("says whose scores these are, and that each counts only beside AP exams", () => {
      expect(uk.home!.how).toMatch(/for applicants with U\.S\. qualifications/);
      expect(uk.home!.how).toMatch(/counts only together with the AP scores/);
      expect(uk.home!.how).toMatch(/makes your offer on those grades/);
      for (const p of uk.home!.programs) expect(p.note, p.at).toMatch(/\bAP\b/);
      // Oxford's entry for the United States could not be read: no Oxford number, from memory or anywhere else
      expect(text({ ...uk, questions: [] })).not.toMatch(/Oxford.{0,80}\b1[0-6]\d0\b/);
      // St Andrews reads a score only from those who send one, and the page never turns that into a demand
      expect(text(uk)).not.toMatch(/St Andrews (requires|asks for|needs)/);
      // the year is named where the university names one, and nowhere else
      for (const p of uk.home!.programs)
        expect(p.note, p.at).toMatch(
          /Cambridge|UCL/.test(p.at)
            ? /for 2027 entry/
            : /St Andrews/.test(p.at)
              ? /September 2027 and September 2028/
              : /names no entry year/
        );
    });

    it("gives every way through the exams a word on every test day, and a day to sit", () => {
      for (const path of plan.paths) {
        expect(Object.keys(path.days).sort(), path.id).toEqual(days);
        expect(path.picks.length, path.id).toBeGreaterThan(0);
        for (const pick of path.picks) {
          expect(days, path.id).toContain(pick.day);
          // never a day that falls inside the visitor's own exams
          expect(path.days[pick.day][0], `${path.id} ${pick.day}`).not.toBe("clash");
        }
        // a band is drawn inside the season, and a day inside the band is never called clear
        if (!path.exams) expect(path.free, path.id).toBeTruthy();
        else {
          expect(path.exams.from >= plan.season[0] && path.exams.to <= plan.season[1]).toBe(true);
          for (const day of days)
            if (day >= path.exams.from && day <= path.exams.to)
              expect(path.days[day][0], `${path.id} ${day}`).toBe("clash");
        }
      }
      for (const day of days) expect(day >= plan.season[0] && day <= plan.season[1]).toBe(true);
    });

    it("counts the centers it names, date by date, as its sentences do", () => {
      const all = plan.centers.regions.flatMap((r) => r.list);
      const on = (day: string) => all.filter((c) => c.days.includes(day)).length;
      expect(days.map(on)).toEqual([24, 23, 17]);
      expect(new Set(all.map((c) => c.name)).size).toBe(all.length);
      for (const c of all) for (const day of c.days) expect(days).toContain(day);
      expect(plan.centers.text).toMatch(/24 centers for March 6, 23 for May 1 and 17 for June 5/);
      expect(uk.taking.centers).toMatch(/24 test centers.*23 for May and 17 for June/);
      // what the page says of the north of England and of Scotland is what the table shows
      const region = (name: string) => plan.centers.regions.find((r) => r.name === name)!.list;
      expect(region("North of England").filter((c) => c.days.includes(days[1]))).toEqual([]);
      expect(region("Scotland").map((c) => c.days.length)).toEqual([3, 2, 1]);
      expect(region("Scotland").filter((c) => c.days.includes(days[2]))).toHaveLength(1);
    });
  });

  it.each(PAGES.filter((p) => p.lang !== "en"))(
    "$at holds the English page's facts: links, days, scores and numbers",
    ({ c, lang, page }) => {
      const facts = (p: CountryPage) => ({
        rules: rulesOf(p).map((r) => [r.url, r.now?.until]),
        programs: p.home?.programs.map((x) => [x.url, x.range, x.least, x.cut, x.average]),
        who: p.who?.choices.map((x) => x.opens),
        whoSource: p.who?.source.link[1],
        school: p.school.items.length,
        until: p.taking.best.until,
        cities: p.taking.cities.length,
        questions: p.questions.length,
        help: p.help.link[1],
      });
      expect(facts(page)).toEqual(facts(c.en));
      // Italian, Vietnamese and Turkish write 9.500, and a clock that runs to 24; Vietnamese names a month by its
      // number
      const asEnglish = (s: string) =>
        lang === "it" || lang === "vi" || lang === "tr"
          ? s
              .replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1")
              .replace("alle 15:00", "alle 3:00")
              .replace("17 giờ", "5 giờ")
              .replace("saatiyle 16.00", "saatiyle 4.00")
              .replace(/tháng \d+/g, "tháng")
          : s;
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
        ...(p.home?.programs.map((x) => `${x.name} ${x.note ?? ""}`) ?? []),
        ...(p.who ? [p.who.ask, p.who.source.text] : []),
        ...(p.who?.choices.map((x) => `${x.label} ${x.answer}`) ?? []),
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
        said(page).flatMap((s, i) => (numbers(asEnglish(s)) === numbers(en[i]) ? [] : [s, en[i]]))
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
