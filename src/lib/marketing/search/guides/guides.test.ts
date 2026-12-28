// The admissions guides: every link is whole, a deadline carries its own last day, and the guide never tells
// a student what nobody can know.
import { describe, expect, it } from "vitest";
import { GUIDE_PAGES } from "@/components/site/routes";
import { countryAt } from "../countries";
import { CHANCES, rateOf } from "./chances";
import { keepTogether, numbersLeftToRight, type GuideLang } from "../countries/languages";
import { GUIDES, guideAt, guidePath, TRANSLATED } from "./index";
import type { GuideWords } from "./types";

const lines = (g: GuideWords): string[] =>
  g.sections.flatMap((s) =>
    s.blocks.flatMap((b) => {
      if ("p" in b) return [b.p];
      if ("list" in b) return b.list.map((i) => (typeof i === "string" ? i : i.text));
      if ("points" in b) return b.points.flat();
      if ("calendar" in b) return b.calendar.flat();
      return "chances" in b ? [b.chances] : [b.test];
    })
  );

/** "These numbers come from the universities' own yearly reports", in each language. */
const REPORTS: Record<GuideLang, RegExp> = {
  en: /universities' own yearly reports/,
  fr: /rapports annuels des universités elles-mêmes/,
  bn: /বিশ্ববিদ্যালয়গুলোর নিজেদের বার্ষিক প্রতিবেদন/,
  ur: /یونیورسٹیوں کی اپنی سالانہ رپورٹوں/,
  hi: /यूनिवर्सिटियों की अपनी सालाना रिपोर्ट/,
  ar: /التقارير السنوية للجامعات نفسها/,
};

const ALL = [
  ...GUIDES.map((guide) => ({ guide, lang: "en" as const, at: guidePath(guide.slug) })),
  ...TRANSLATED.map(({ guide, lang }) => ({ guide, lang, at: guidePath(guide.slug, lang) })),
];

describe.each(ALL)("the guide at $at", ({ guide, lang, at }) => {
  it("belongs to a country page and is in the sitemap's list", () => {
    expect(countryAt(guide.slug)).toBeDefined();
    expect(GUIDE_PAGES).toContain(at);
    expect(guide.title.length).toBeLessThanOrEqual(60);
    expect(guide.description.length).toBeLessThanOrEqual(170);
  });

  it("has one address for each part, and links that are whole", () => {
    const ids = guide.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const line of lines(guide)) {
      // what is left once every link and bold word is taken out holds none of their marks
      const rest = line
        .replace(/\[[^\]]+\]\((https?:\/\/|\/)[^)\s]+\)/g, "")
        .replace(/\*\*[^*]+\*\*/g, "");
      expect(rest, line).not.toMatch(/[[\]]|\*\*|https?:/);
    }
  });

  it("points inside its own country page, never at another country's", () => {
    const own = [
      ...lines(guide)
        .join(" ")
        .matchAll(/\]\((\/[^)]*)\)/g),
    ].map((m) => m[1]);
    expect(own.length).toBeGreaterThan(0);
    for (const to of own)
      expect(to).toMatch(
        new RegExp(
          `^/contact$|^/sat-prep/${guide.slug}${lang === "en" ? "" : `/${lang}`}(#spw-(worth|taking))?$`
        )
      );
  });

  it("promises nothing, and says where the numbers come from", () => {
    const all = lines(guide).join(" ");
    expect(all).not.toMatch(
      /—|\bpromise|guarantee|garanti[re]|\bPro plan\b|গ্যারান্টি|গ্যারান্টী|ضمانت|गारंटी|गारण्टी|نضمن/i
    );
    expect(all).toMatch(REPORTS[lang]);
  });
});

it("lists only the guides there are", () => {
  expect(GUIDE_PAGES).toHaveLength(ALL.length);
});

// Each language says what the English says: a fact changed in one and not in the other fails here.
describe.each(ALL.filter((g) => g.lang !== "en"))("the guide at $at", ({ guide, lang }) => {
  const en = guideAt(guide.slug)!;
  const shape = (g: GuideWords) =>
    g.sections.map((s) => ({
      id: s.id,
      until: s.until,
      blocks: s.blocks.map((b) => {
        const kind = Object.keys(b)[0];
        if ("p" in b) return { kind, until: b.until };
        if ("list" in b)
          return { kind, untils: b.list.map((i) => (typeof i === "string" ? "" : i.until)) };
        if ("points" in b) return { kind, rows: b.points.length };
        return "calendar" in b ? { kind, rows: b.calendar.length } : { kind };
      }),
    }));

  it("has the same parts, in the same order, with the same last days", () => {
    expect(shape(guide)).toEqual(shape(en));
  });

  it("opens the same pages, line by line", () => {
    const links = (g: GuideWords) =>
      lines(g).map((l) =>
        [...l.matchAll(/\]\(([^)]*)\)/g)]
          .map((m) => m[1].replace(`/sat-prep/${g.slug}/${lang}`, `/sat-prep/${g.slug}`))
          .sort()
      );
    expect(links(guide)).toEqual(links(en));
  });

  it("holds the same numbers, line by line", () => {
    // 9,000 and 9 000 are one number; links are compared above
    const numbers = (g: GuideWords) =>
      lines(g).map((l) =>
        (
          l
            .replace(/\]\([^)]*\)/g, "]")
            .replace("23 h 59", "11:59")
            .replace(/একাদশ|گیارہویں/g, "11")
            .replace(/(\d)[,\u00a0](?=\d{3}(?!\d))/g, "$1")
            .match(/\d+/g) ?? []
        ).sort()
      );
    const [a, b] = [numbers(guide), numbers(en)];
    const apart = a.flatMap((n, i) =>
      n.join() === b[i].join() ? [] : [`${n.join()} / ${b[i].join()}: ${lines(en)[i]}`]
    );
    expect(apart).toEqual([]);
  });
});

it("never lets a French line break before its sign or inside a number", () => {
  expect(keepTogether("« Oui », dit-il : 9 000 $ ?")).toBe(
    "«\u00a0Oui\u00a0», dit-il\u00a0: 9\u00a0000\u00a0$\u00a0?"
  );
  expect(keepTogether("en 2025 et 160 élèves")).toBe("en 2025 et 160 élèves");
});

it("reads a number from left to right inside a line that runs the other way", () => {
  const closed = (run: string) => `\u2066${run}\u2069`;
  expect(numbersLeftToRight("بين 1470–1540 أو $9,500 مع I-20")).toBe(
    `بين ${closed("1470–1540")} أو ${closed("$9,500")} مع I-20`
  );
  expect(numbersLeftToRight("[30% منهم](https://a.edu/2027-28.pdf)")).toBe(
    `[${closed("30%")} منهم](https://a.edu/2027-28.pdf)`
  );
});

describe("the chances table", () => {
  it("is worked out from the printed counts, hardest first", () => {
    const at = (name: string) => rateOf(CHANCES.find((c) => c.at === name)!);
    expect(at("Bowdoin")).toBe("1.3%");
    expect(at("Rochester")).toBe("18%");
    expect(at("Michigan State")).toBe("88%");
    const rates = CHANCES.map((c) => c.admitted / c.applied);
    expect([...rates].sort((a, b) => a - b)).toEqual(rates);
  });
});
