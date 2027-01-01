import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = (name: string) =>
  readFileSync(join(__dirname, name), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** A quiz loads some of these files a second time, and then they come last. Two rules of the same weight for the same
 *  element swap when that happens, and the page looks different after the quiz than before it. */
describe("a quiz in between does not change how a page looks", () => {
  it("the day's card keeps its own room over the glass card's", () => {
    const sets = css("homework.module.css").match(/\.side[^{},]*\{[^}]*\bpadding:/g) ?? [];
    expect(sets).toHaveLength(2);
    for (const rule of sets) expect(rule).toMatch(/^\.side\.side \{/);
  });

  it("the Library's tabs leave their weight to the shell, which sets every button's font", () => {
    const rule = /\.filter button,\s*\.pager button \{([^}]*)\}/.exec(css("library.module.css"));
    expect(rule?.[1]).toContain("height: 44px");
    expect(rule?.[1]).not.toContain("font");
  });
});
