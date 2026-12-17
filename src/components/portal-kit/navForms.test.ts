import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cellCss, earlyLens, formsFor } from "./navForms";

// The five portals' menus before the screen is known (navForms.ts): both forms drawn, CSS shows one.
const app = join(__dirname, "../../app");
const read = (path: string) => readFileSync(join(app, path), "utf8");
const css = read("dashboard/student/_portal/shell.module.css");
const NAVS = [
  "dashboard/student/_portal/StudentNav.tsx",
  "dashboard/parent/_portal/Portal.tsx",
  "tutor/_portal/Shell.tsx",
  "admin/_portal/AdminPortal.tsx",
  "school/_portal/Frame.tsx",
];

describe("the menus before the screen is known", () => {
  it("draws both forms until the screen is known, then its own", () => {
    expect(formsFor(null)).toEqual(["rail", "bar"]);
    expect(formsFor(true)).toEqual(["rail"]);
    expect(formsFor(false)).toEqual(["bar"]);
  });

  it("places the bar's cells and both lenses by CSS alone", () => {
    expect(cellCss(3, 5)).toEqual({ x: "300%", width: "20%" });
    expect(earlyLens("bar", 2, 4)).toEqual({ x: "200%", width: "25%", y: 0 });
    expect(earlyLens("rail", 2, 4)).toEqual({
      x: 0,
      y: "calc(2 * (var(--cell) + 4px))",
      width: "100%",
    });
  });

  it("shows one form by the rail's own query, the one useRailNow reads", () => {
    const query = "(min-width: 960px) and (hover: hover)";
    expect(css).toContain(`@media ${query} {\n  .items[data-form="bar"] {\n    display: none;`);
    expect(css).toContain(
      `@media not (${query}) {\n  .items[data-form="rail"] {\n    display: none;`
    );
    // the earlier rule hid a phone bar's cells until scripts had placed them: nothing waits now
    expect(css).not.toMatch(/data-places/);
  });

  it("is how every portal draws its menu", () => {
    for (const path of NAVS) {
      const file = read(path);
      expect(file, path).toMatch(/formsFor\(railNow\)/);
      expect(file, path).toMatch(/data-form=\{form\}/);
      expect(file, path).not.toMatch(/data-places/);
    }
    // the school portal reads the screen as the others do, not with a copy of its own
    expect(read("school/_portal/Frame.tsx")).not.toMatch(/matchMedia/);
  });
});
