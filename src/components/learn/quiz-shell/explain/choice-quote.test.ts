import { describe, expect, it } from "vitest";
import { findQuote } from "@/lib/explanations/quotes";
import { around, edged, opening, reversal } from "./choice-quote";

describe("the words before a quoted piece", () => {
  it("keeps a not that belongs to the piece", () => {
    expect(reversal("Historians before 1750 did not account for ")).toBe("not account for ");
    expect(reversal("The museum didn’t say ")).toBe("didn’t say ");
    expect(reversal("The first is, unlike Ann’s <i>")).toBe("unlike Ann’s ");
  });
  it("leaves out a not of another clause, and every other word", () => {
    expect(reversal("It is not old, and the owner sold ")).toBe("");
    expect(reversal("The painter bought a few cans of ")).toBe("");
    expect(reversal("The notes say that ")).toBe("");
    expect(reversal("The film Instructions Not Included ")).toBe("");
  });
});

describe("the words around the lit pieces of a long choice", () => {
  const quote = (choice: string, ...lit: string[]) => {
    const spans = lit.map((w) => ({ start: choice.indexOf(w), end: choice.indexOf(w) + w.length }));
    const { before, after } = around(choice, spans);
    return lit.map((w, i) => before[i] + w).join("") + after;
  };
  const long =
    "If the water in the northern lake is warm, then the share of salt in the first bottle is equal to that in the second bottle, which was filled a week later by the same three students.";

  it("says what the lit words are about", () => {
    const row = quote(long, "equal to that in the second bottle");
    expect(row).toMatch(
      /^\u2026\u00a0.*share of salt in the first bottle is equal to that in the second/
    );
    expect(row).toMatch(/\u00a0\u2026$/);
    expect(row.length).toBeLessThan(130);
  });
  it("prints no mark of italics, in either way they are stored", () => {
    const tagged = `The crew of the shuttle [[i]]Columbia[[/i]] and of the <i>Atlas</i> ${long}`;
    expect(quote(tagged, "The crew")).toMatch(
      /^The crew of the shuttle Columbia and of the Atlas If/
    );
  });
  it("keeps two quotations apart", () => {
    const choice =
      "The baker made the wedding cake to “win a prize” in response to the older and much larger shop across the wide street, one known for “cheap bread.”";
    const row = quote(choice, "win a prize", "cheap bread");
    expect(row).toMatch(/“win a prize”.*\u00a0… “cheap bread.”$/);
    expect(row.match(/[“”]/g)).toHaveLength(4);
  });
  it("fills a short gap and dots a long one", () => {
    expect(quote(long, "If the water", "in the northern lake is warm")).toContain(
      "If the water in the northern lake is warm"
    );
    const far = quote(long, "warm", "three students");
    expect(far).toMatch(/\u00a0\u2026 three students\.$/);
    expect(far).toContain("the water in the northern lake is warm");
    expect(quote(long, "If the water", "three students.")).toMatch(
      /^If the water in the northern lake is warm.* first bottle\u00a0\u2026 three students\.$/
    );
  });
  it("does not end on a word that promises more", () => {
    const row = quote(
      `${long.slice(0, 101)}ones that ${"stood by the door and ".repeat(6)}`,
      "is warm"
    );
    expect(row).toMatch(/\p{L}{4,}\u00a0\u2026$/u);
    expect(row).not.toMatch(/\b(?:the|of|and|that|in|is)\u00a0\u2026$/);
  });
  it("does not break off on a cannot, which would read as a denial", () => {
    const row = quote(
      "\u201cThe value of the old canals in the valley today cannot be put too high, since every farm there still takes nearly all of its water in the dry months from the canals.\u201d",
      "in the valley today",
      "nearly all of its water in the dry months from the canals"
    );
    expect(row).toMatch(/today/);
    expect(row).not.toMatch(/cannot\s*\u2026/);
  });
  it("does not cut a name in two before the lit words", () => {
    const start =
      "the people who worked at the river for years found that the frogs of the species";
    const rows = Array.from({ length: 24 }, (_, n) => {
      const more =
        "then as well as now and also in all of the years to come and at any time of day or night or so".split(
          " "
        );
      return quote(`${start} X. laevis ${more.slice(0, n).join(" ")} lived there`, "lived there");
    });
    expect(rows.some((row) => /^…\sX\. laevis/.test(row))).toBe(true);
    expect(rows.filter((row) => /^…\slaevis/.test(row))).toEqual([]);
  });
  it("keeps a not that comes right after the cut, and what it denies", () => {
    const study =
      "the study of the first group is a sound one, but the study of the second group likely";
    const row = quote(
      `${study} does not reliably show how the animals lived in the wild.`,
      "a sound one"
    );
    expect(row).toMatch(/likely does not reliably(?: show)?\u00a0\u2026$/);
    const short =
      "The young ones swim up to the warm water right after hatching, whereas the ones of the south";
    expect(quote(`${short} do not.`, "right after hatching")).toMatch(/do not\.$/);
  });
  it("leaves out a not that a but answers, whole", () => {
    const choice =
      "The best soup in this town is sold not at the market, the station, or the old hotel but at the small red house, which has no sign.";
    const at = (words: string) => findQuote(choice, words)![0];
    const { before } = around(choice, [at("The best soup"), at("at the small red house")], 90);
    expect(before[1]).toMatch(/\u2026 $/);
    expect(before[1]).not.toMatch(/\bnot\b|\bbut\b/);
    expect(before[1]).toMatch(/in this town/);
    expect(reversal("sold not at the market or the station but ")).toBe("");
  });
  it("keeps a verb that turns the lit words around", () => {
    expect(reversal("than the small ones, but they avoid some of the ")).toBe("avoid some of the ");
    expect(reversal("The later drafts lacked ")).toBe("lacked ");
  });
  it("stays in the sentence of the lit words, and keeps math whole", () => {
    expect(
      quote(`${"The day was very long, and ".repeat(5)}it was cold. ${long}`, "the water")
    ).toMatch(/^\u2026\u00a0If the water/);
    const math = `${"The slope of the first line is ".repeat(4)}\\(\\frac{1}{2}x + 3\\) or more`;
    expect(quote(math, "or more")).toBe("\u2026\u00a0or more");
  });
});

describe("the start of a long choice", () => {
  it("is never cut inside italics, in either way of storing them", () => {
    const rest =
      " is a book that many people have read since then, and they still talk about its end.";
    for (const [on, off] of [
      ["<i>", "</i>"],
      ["[[i]]", "[[/i]]"],
    ]) {
      const row = opening(
        `In the later years of the century, ${on}The Long Way Home by the Sea and Back${off}${rest}`,
        50
      );
      expect(row.split(on)).toHaveLength(2);
      expect(row.split(off)).toHaveLength(2);
      expect(row).toMatch(/\u2026$/);
    }
  });
});

describe("the marks at the edges of lit words", () => {
  const printed = (choice: string, words: string) => {
    const [{ start, end }] = findQuote(choice, words)!;
    return choice.slice(0, start) + edged(words, choice, { start, end }) + choice.slice(end);
  };
  it("prints each mark once", () => {
    const quoted = "\u201cThe old songs join sorrow and reflection.\u201d";
    expect(printed(quoted, "sorrow and reflection.\u201d")).toBe(quoted);
    const term = "The term \u201cbuzz,\u201d which is short, is old.";
    expect(printed(term, "\u201cbuzz,\u201d")).toBe(term);
    expect(printed(term, "buzz")).toBe(term);
  });
  it("keeps the marks that belong to the words", () => {
    const early = "It opens at 7 a.m. on most days.";
    expect(printed(early, "at 7 a.m.")).toBe(early);
    const owned = "It names the farmers\u2019 songs.";
    expect(printed(owned, "the farmers\u2019")).toBe(owned);
  });
});
