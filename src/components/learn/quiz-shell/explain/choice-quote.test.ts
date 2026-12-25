import { describe, expect, it } from "vitest";
import { around, reversal } from "./choice-quote";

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
  it("stays in the sentence of the lit words, and keeps math whole", () => {
    expect(
      quote(`${"The day was very long, and ".repeat(5)}it was cold. ${long}`, "the water")
    ).toMatch(/^\u2026\u00a0If the water/);
    const math = `${"The slope of the first line is ".repeat(4)}\\(\\frac{1}{2}x + 3\\) or more`;
    expect(quote(math, "or more")).toBe("\u2026\u00a0or more");
  });
});
