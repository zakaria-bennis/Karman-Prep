import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = (name: string) =>
  readFileSync(join(__dirname, name), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** A quiz loads some of these files a second time, and then they come last. Two rules of the same weight for the same
 *  element swap when that happens, and the page looks different after the quiz than before it. */
describe("a quiz in between does not change how a page looks", () => {
  it("the glass card's own look gives way to the card's that wears it", () => {
    const rules = css("library.module.css").match(/^[^\s@}][^{}]*\.glass\b[^{}]*\{/gm) ?? [];
    expect(rules).toEqual([":where(.glass) {"]);
  });

  it("the Library's tabs leave their weight to the shell, which sets every button's font", () => {
    const rule = /\.filter button,\s*\.pager button \{([^}]*)\}/.exec(css("library.module.css"));
    expect(rule?.[1]).toContain("height: 44px");
    expect(rule?.[1]).not.toContain("font");
  });

  it("Day and Week share the width, and the key's buttons look as the shell's do", () => {
    expect(css("homework.module.css")).toMatch(/\.homework \.views button \{\s*flex: 1 1 0;/);
    expect(css("library.module.css")).toMatch(/\.key button \{\s*margin: 0;\s*font: inherit;/);
  });

  it("the Challenge window's title is the same size over the Library as over Homework", () => {
    const rules = css("homeworkChallenge.module.css").match(/^\s*[^\s@}][^{}]*\bh2 \{/gm) ?? [];
    expect(rules.map((r) => r.trim())).toEqual([".card.card h2 {", ".card.card h2 {"]);
  });

  it("a workshop's Join wears the yellow it was given: the plain button's gray is no stronger", () => {
    const rules =
      css("workshops.module.css").match(/^[^\s@}][^{}]*a\.join \{[^}]*--brand-go/gm) ?? [];
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatch(/^\.row a\.join/);
  });

  it("the end of a set keeps its own ring and room, beside the day's page whose pieces it wears", () => {
    const end = css("play/activityEnd.module.css");
    expect(end).toMatch(/^\.fill\.fill \{\s*stroke: var\(--ring\)/m);
    expect(end).toMatch(/^\.main\.main \{\s*gap: 14px/m);
  });
});
