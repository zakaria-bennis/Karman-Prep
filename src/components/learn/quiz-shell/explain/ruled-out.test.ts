import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Founder, Dec 27, 2026: a choice that an explanation rules out turns gray. No line runs through it, level or slanted.
it("draws no line through a choice that is ruled out", () => {
  const files = readdirSync(__dirname).filter(
    (f) => /\.(css|tsx?)$/.test(f) && !/\.test\./.test(f)
  );
  expect(files.length).toBeGreaterThan(10);
  for (const file of files) {
    const text = readFileSync(join(__dirname, file), "utf8");
    expect(text, file).not.toMatch(
      /line-through|to top right|to bottom right|<s>|data-s(?:lant|truck)/
    );
  }
});
