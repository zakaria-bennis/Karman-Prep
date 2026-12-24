// The admissions guides: every link is whole, a deadline carries its own last day, and the guide never tells
// a student what nobody can know.
import { describe, expect, it } from "vitest";
import { GUIDE_PAGES } from "@/components/site/routes";
import { countryAt } from "../countries";
import { CHANCES, rateOf } from "./chances";
import { GUIDES, guidePath } from "./index";
import type { Guide } from "./types";

const lines = (g: Guide): string[] =>
  g.sections.flatMap((s) =>
    s.blocks.flatMap((b) => {
      if ("p" in b) return [b.p];
      if ("list" in b) return b.list.map((i) => (typeof i === "string" ? i : i.text));
      if ("points" in b) return b.points.flat();
      if ("calendar" in b) return b.calendar.flat();
      return "chances" in b ? [b.chances] : [b.test];
    })
  );

describe.each(GUIDES)("the guide for $slug", (guide) => {
  it("belongs to a country page and is in the sitemap's list", () => {
    expect(countryAt(guide.slug)).toBeDefined();
    expect(GUIDE_PAGES).toContain(guidePath(guide.slug));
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
      expect(to).toMatch(new RegExp(`^/contact$|^/sat-prep/${guide.slug}(#spw-(worth|taking))?$`));
  });

  it("promises nothing, and says where the numbers come from", () => {
    const all = lines(guide).join(" ");
    expect(all).not.toMatch(/—|\bpromise|guarantee|\bPro plan\b/i);
    expect(all).toMatch(/universities' own yearly reports/);
  });
});

it("lists only the guides there are", () => {
  expect(GUIDE_PAGES).toHaveLength(GUIDES.length);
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
