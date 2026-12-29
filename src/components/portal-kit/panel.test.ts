// A panel keeps its one column to its own width, whatever a list inside it holds.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const css = readFileSync(join(import.meta.dirname, "kit.module.css"), "utf8");

it("never lets a wide line widen a panel past its own edge", () => {
  const panel = /\n\.panel \{([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(panel).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});
