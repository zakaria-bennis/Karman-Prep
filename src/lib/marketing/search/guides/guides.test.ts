// The admissions guides: every link is whole, a deadline carries its own last day, and the guide never tells
// a student what nobody can know.
import { describe, expect, it } from "vitest";
import { GUIDE_PAGES } from "@/components/site/routes";
import { countryAt } from "../countries";
import { CHANCES, rateOf } from "./chances";
import { GUIDES, GUIDES_FR, guideAt, guidePath } from "./index";
import type { GuideWords } from "./types";
import { keepTogether } from "./words";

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

const ALL = [
  ...GUIDES.map((guide) => ({ guide, lang: "en" as const, at: guidePath(guide.slug) })),
  ...GUIDES_FR.map((guide) => ({ guide, lang: "fr" as const, at: guidePath(guide.slug, "fr") })),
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
          `^/contact$|^/sat-prep/${guide.slug}${lang === "fr" ? "/fr" : ""}(#spw-(worth|taking))?$`
        )
      );
  });

  it("promises nothing, and says where the numbers come from", () => {
    const all = lines(guide).join(" ");
    expect(all).not.toMatch(/—|\bpromise|guarantee|garanti[re]|\bPro plan\b/i);
    expect(all).toMatch(
      lang === "fr"
        ? /rapports annuels des universités elles-mêmes/
        : /universities' own yearly reports/
    );
  });
});

it("lists only the guides there are", () => {
  expect(GUIDE_PAGES).toHaveLength(ALL.length);
});

// The French says what the English says: a fact changed in one and not in the other fails here.
describe.each(GUIDES_FR)("the French guide for $slug", (fr) => {
  const en = guideAt(fr.slug)!;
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
    expect(shape(fr)).toEqual(shape(en));
  });

  it("opens the same pages, line by line", () => {
    const links = (g: GuideWords) =>
      lines(g).map((l) =>
        [...l.matchAll(/\]\(([^)]*)\)/g)]
          .map((m) => m[1].replace(`/sat-prep/${g.slug}/fr`, `/sat-prep/${g.slug}`))
          .sort()
      );
    expect(links(fr)).toEqual(links(en));
  });

  it("holds the same numbers, line by line", () => {
    // 9,000 and 9 000 are one number; links are compared above
    const numbers = (g: GuideWords) =>
      lines(g).map((l) =>
        (
          l
            .replace(/\]\([^)]*\)/g, "]")
            .replace("23 h 59", "11:59")
            .replace(/(\d)[,\u00a0](?=\d{3}(?!\d))/g, "$1")
            .match(/\d+/g) ?? []
        ).sort()
      );
    const [a, b] = [numbers(fr), numbers(en)];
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
