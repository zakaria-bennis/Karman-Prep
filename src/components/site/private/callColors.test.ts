// The call form carries its own accent: it opens over onboarding too, where none of the Private page's
// sections stand around it, and there the chosen day and time had no fill and could not be read.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/app/(site)/styles/private.css", "utf8");

it("gives the call form its color by day and by night, whatever page it opens on", () => {
  const rules = [...css.matchAll(/([^{}]+)\{\s*--a:/g)].map((m) => m[1]);
  expect(rules).toHaveLength(2);
  for (const rule of rules) expect(rule).toMatch(/\.cf\b/);
  expect(rules[1]).toContain('[data-mode="dark"]');
});
