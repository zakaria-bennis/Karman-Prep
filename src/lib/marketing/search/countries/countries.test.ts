// The country pages: every address is known to the site, no page carries another country's words, and none
// says what we could not confirm.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GUIDE_PAGES, HELD_PAGES, ROUTES, SITE_PAGES } from "@/components/site/routes";
import { llmsText } from "@/lib/marketing/llms";
import { PUBLIC_SITEMAP_PATHS } from "@/lib/marketing/public-pages";
import { CENTER_FEE, countOf, TRIP_PLACES } from "./china-trip";
import { BUILT_COUNTRIES, COUNTRIES, countryAt, languagesOf, otherLangOf, pathOf } from "./index";
import { LANGUAGES, OTHER_LANGS, type Lang } from "./languages";
import type { CountryPage } from "./types";
import { ALABAMA, MISSISSIPPI, nextGoal, PROGRAMS } from "../programs";
import { FEE_ABROAD, SAT_TESTS } from "../sat-tests";
import { STATIC_SAT_DATES } from "@/lib/sat-dates-static";
import { CSAT_DAY, KOREA_EXPECTED_SATS } from "./south-korea";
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
  china: "中国",
  "south-korea": "한국",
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

  // Italy, Vietnam, the United Kingdom, Turkey, China and South Korea, since 2026-12-27: built, and not yet seen by
  // the founder
  it("a country that waits for a yes is on no list, and its address is not found", () => {
    expect(HELD.map((c) => c.slug)).toEqual([
      "italy",
      "vietnam",
      "united-kingdom",
      "turkey",
      "china",
      "south-korea",
    ]);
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
      // Italy has one scholarship set by SAT score, and Vietnam, China and South Korea none; the United Kingdom has the
      // Sutton Trust's free program and no award set by a score. No other official page was found (their research
      // files), and the page then shows fewer rather than one nobody confirmed
      const found: Record<string, number> = {
        italy: 1,
        vietnam: 0,
        "united-kingdom": 1,
        china: 0,
        "south-korea": 0,
      };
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
    // what the page says, not what a university named its own address (Duke Kunshan's has "optional" in it)
    expect(text(page).replace(/https?:\/\/[^"]+/g, "")).not.toMatch(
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

  // China's page is a trip: College Board lists no center on the mainland, and the page may not say more about
  // that, or about documents, than College Board does (docs/search/china.md, "Publish with care")
  it("says only what College Board prints about testing from the Chinese mainland", () => {
    const china = BUILT_COUNTRIES.find((c) => c.slug === "china")!;
    const { en } = china;
    const all = text(en);
    // no center is listed: never that the test is banned, closed or not allowed, and never a reason
    expect(en.lede).toMatch(/^College Board lists no SAT test center on the Chinese mainland/);
    expect(all).not.toMatch(/\bban(ned|s)?\b|forbid|prohibit|illegal|not allowed|suspend/i);
    expect(en.taking.centers).toMatch(/We found no College Board page that says why/);
    // Hong Kong and Macau are named as what they are, once, and never as another country
    expect(en.lede).toMatch(/Hong Kong or Macau, both Special Administrative Regions of China/);
    expect(all).not.toMatch(/another country|abroad|foreign|Taiwan|visa/i);
    expect(text(china.zh!)).toMatch(/香港或澳门这两个中国的特别行政区/);
    expect(text(china.zh!)).not.toMatch(/出国|出境|国外|台湾|签证/);
    // which document a student from the mainland shows is not settled by College Board's two rules: the page asks
    expect(en.taking.id).toMatch(
      /^College Board prints two rules and doesn't say which one covers/
    );
    expect(en.taking.id).toMatch(/ask HKEAA or College Board which document/);
    expect(en.taking.id).not.toMatch(/you (need|must|have to)|is enough|will be accepted/i);
    // an HKU number is an expected lower boundary beside AP exams, the two 1190s are minimums, and a bar with two
    // ends is the middle half of a class: each says which it is
    for (const p of en.home!.programs.filter((x) => x.at === "HKU")) {
      expect(p.note, p.name).toMatch(
        /^HKU prints this as \d AP subjects at grade \d with SAT \d{4}/
      );
      expect(p.note, p.name).toContain(`SAT ${p.least}`);
      expect(p.note, p.name).toMatch(
        /expected lower boundary for 2027 entry.*not a guarantee of admission/
      );
    }
    expect(en.home!.how).toMatch(/They are not cutoffs/);
    expect(en.home!.programs.filter((p) => p.range).map((p) => p.at)).toEqual([
      "Duke Kunshan",
      "HKUST",
    ]);
    for (const p of en.home!.programs.filter((x) => x.least === 1190))
      expect(p.name).toBe("Minimum to apply");
    // none of it is a Gaokao candidate's way in, and the page says so where the numbers stand
    for (const words of [en.home!.how, en.use!.ask!, en.school.items[1][1], en.questions[3][1]])
      expect(words).toMatch(/Gaokao/);
    // the Gaokao's date for 2027 was read on one region's notice: it is "expected" wherever it stands
    for (const day of Object.keys(en.taking.clash))
      expect(en.taking.clash[day]).toMatch(/Gaokao, expected to start on June 7/);
    // no scholarship by SAT score was found at these universities, and no U.S. measure is described
    expect(en.money).toEqual([]);
  });

  it("lists China's centers as counted: the sums the page prints are the lists' own", () => {
    const china = BUILT_COUNTRIES.find((c) => c.slug === "china")!;
    const trip = china.trip!;
    expect(Object.keys(trip).sort()).toEqual(SAT_TESTS.map((t) => t.day));
    const count = (day: string) => TRIP_PLACES.map((place) => countOf(trip[day][place]));
    // Hong Kong: rooms, and how many showed no seat; Macau: centers
    expect(count("2027-03-06")).toEqual([
      { venues: 5, rooms: 11, full: 7, fee: 5 },
      { venues: 7, rooms: 7, full: 1, fee: 5 },
    ]);
    expect(count("2027-05-01")).toEqual([
      { venues: 2, rooms: 6, full: 1, fee: 2 },
      { venues: 2, rooms: 2, full: 0, fee: 0 },
    ]);
    expect(count("2027-06-05")).toEqual([
      { venues: 2, rooms: 2, full: 1, fee: 2 },
      { venues: 8, rooms: 8, full: 0, fee: 5 },
    ]);
    // every Hong Kong center adds the fee; the three in Macau that don't are the ones the page names
    const free = new Set(
      Object.values(trip).flatMap((d) => d.macau.venues.filter((v) => !v.fee).map((v) => v.name))
    );
    expect([...free].sort()).toEqual([
      "City University of Macau (ITTC)",
      "Macau Fong Chong School of Taipa",
      "Pui Ching Middle School",
    ]);
    for (const name of free) expect(china.en.taking.pay).toContain(name.replace(" (ITTC)", ""));
    for (const lang of ["en", "zh"] as const) {
      const page = china[lang]!;
      expect(page.trip!.feeAll).toContain(String(FEE_ABROAD + CENTER_FEE));
      expect(page.trip!.fee).toContain(String(CENTER_FEE));
      expect(page.taking.best.text).toMatch(
        /\b11\b.*\b7\b.*\b26\b.*\b7\b.*\b11\b.*\b6\b.*\b7\b|11.*7.*26.*11.*7.*7.*6/
      );
    }
    for (const list of Object.values(trip).flatMap((d) => Object.values(d)))
      expect(list.read).toMatch(/^2026-1[02]-\d\d$/);
  });

  // No Korean university prints an SAT score, and the routes at Yonsei, Korea University and KAIST are for Koreans
  // schooled abroad or for foreign citizens (docs/search/south-korea.md, "Publish with care"): the page has no
  // list of scores at home, says so on its first screen, and never lets a score look like the door of a Korean
  // citizen schooled in Korea
  it("says what South Korea's page can and cannot tell, and whose each SAT route is", () => {
    const korea = BUILT_COUNTRIES.find((c) => c.slug === "south-korea")!;
    const { goes, home, lede, use, questions } = korea.en;
    expect(home).toBeUndefined();
    expect(korea.ko!.home).toBeUndefined();
    expect(lede).toMatch(/^No Korean university's page that we read prints an SAT score/);
    expect(lede).toMatch(/can't tell you what score gets you in at home/);
    expect(korea.ko!.lede).toMatch(/SAT 점수가 적혀 있지 않아요.*알려 드릴 수 없어요/);
    const by = (label: RegExp) => goes!.choices.find((c) => label.test(c.label))!;
    expect(goes!.choices).toHaveLength(5);
    expect(by(/schooled abroad/).who).toMatch(/Years at a school in Korea don't count/);
    expect(by(/foreign citizen/).who).toMatch(
      /^Foreign citizens only\..*Korean citizenship, a dual citizen included, can't apply/
    );
    const atHome = by(/from a high school in Korea/);
    expect(atHome.sat).toMatch(
      /No score on this page opens Yonsei, Korea University or KAIST for a Korean citizen schooled in Korea/
    );
    expect(atHome.last.day).toBeUndefined();
    expect(atHome.code).toBeUndefined();
    expect(questions[0][1]).toMatch(/^Only on the tracks named on this page/);
    for (const r of use!.list.filter((x) => /international/.test(x.name)))
      expect(r.rule, r.name).toMatch(/can't apply|rules an applicant out/);
    // Yonsei's next date is our arithmetic from last year's, and says so
    expect(by(/schooled abroad/).last.text).toMatch(/our arithmetic from last year's date/);
    // the only score on a Korean campus is a section score, as proof of English: never a total to get in
    const all = text(korea.en);
    expect(all).toMatch(
      /Reading and Writing score of 510 or higher is one of the proofs of English/
    );
    expect(all).not.toMatch(
      /cutoff|average of|SAT (total|score) of \d{4}|Underwood|SUNY Korea (takes|asks)/
    );
    // the fall test days are the ones College Board calls anticipated, and the page calls each one expected
    const known = STATIC_SAT_DATES.map((d) => d.test_date);
    for (const day of KOREA_EXPECTED_SATS) expect(known, day).toContain(day);
    expect(goes!.expectedDays).toEqual(KOREA_EXPECTED_SATS);
    expect(goes!.examDay).toBe(CSAT_DAY);
    const sentences = Object.values(JSON.parse(all) as object)
      .flatMap((v) => JSON.stringify(v).split(/(?<=[.!?])\s+|","|":"/))
      .filter((x) => /August 28|September 18|October 9|November 6|December 4/.test(x));
    expect(sentences.length).toBeGreaterThan(4);
    for (const said of sentences) expect(said).toMatch(/expect/);
    // every day a mark is measured against is a test day on the page, or stands between two of them
    for (const c of goes!.choices)
      if (c.last.day)
        expect([...SAT_TESTS.map((t) => t.day), ...KOREA_EXPECTED_SATS], c.label).toContain(
          c.last.day
        );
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
        trip: Object.keys(p.trip ?? {}).length,
        goes: p.goes && [
          p.goes.expectedDays,
          p.goes.examDay,
          p.goes.choices.map((x) => [x.last.day, x.now?.until, x.links.map((l) => l[1])]),
        ],
        school: p.school.items.length,
        until: p.taking.best.until,
        cities: p.taking.cities.length,
        questions: p.questions.length,
        help: p.help.link[1],
      });
      expect(facts(page)).toEqual(facts(c.en));
      // Italian, Vietnamese and Turkish write 9.500, and a clock that runs to 24; Vietnamese, Chinese and Korean name a
      // month by its number
      const asEnglish = (s: string) =>
        lang === "ko"
          ? s.replace(/\d+월/g, "월")
          : lang === "it" || lang === "vi" || lang === "tr"
            ? s
                .replace(/(\d)\.(?=\d{3}(?!\d))/g, "$1")
                .replace("alle 15:00", "alle 3:00")
                .replace("17 giờ", "5 giờ")
                .replace("saatiyle 16.00", "saatiyle 4.00")
                .replace(/tháng \d+/g, "tháng")
            : lang === "zh"
              ? s.replace(/\d+ 月/g, "月")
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
        ...Object.values(p.trip ?? {}).map((x) => (typeof x === "string" ? x : "")),
        ...(p.goes ? [p.goes.intro, p.goes.note] : []),
        ...(p.goes?.choices.flatMap((x) => [
          `${x.label} ${x.who}`,
          x.sat,
          x.code ?? "",
          x.by,
          x.now?.text ?? "",
          `${x.last.text} ${x.last.before ?? ""} ${x.last.after ?? ""}`,
        ]) ?? []),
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
