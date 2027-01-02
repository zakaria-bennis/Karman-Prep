// The open list of a choice is drawn by the browser on the page's own light or dark ground: its words take the color that
// goes with it, and never one of their own.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const css = readFileSync(join(__dirname, "statuses.module.css"), "utf8");

it("the choices are readable in light and in dark", () => {
  const rule = /\.when option,\s*\.add option \{([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(rule).toMatch(/background-color: Canvas;/);
  expect(rule).toMatch(/[^-]color: CanvasText;/);
});

// the browser grays a choice that can't be chosen, whatever its color here: on dark nobody can read it
it("the row that only says what to choose is not in the list", () => {
  const page = readFileSync(join(__dirname, "OwnSession.tsx"), "utf8");
  for (const row of page.match(/<option[^>]*disabled[^>]*>/g) ?? [])
    expect(row).toContain("hidden");
});
