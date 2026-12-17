import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as satDates from "./sat-dates-static";

/**
 * scripts/overnight/seed-personas.mjs loads this module under plain node (which strips the types but
 * resolves no "@/" paths and no other TypeScript file), taking only the raw official list. So the
 * module must keep exporting that array under this name and must import nothing.
 */
describe("the official SAT date list the local seed loads", () => {
  it("exports STATIC_SAT_DATES as a list of dates", () => {
    expect(Array.isArray(satDates.STATIC_SAT_DATES)).toBe(true);
    expect(satDates.STATIC_SAT_DATES.length).toBeGreaterThan(0);
    for (const d of satDates.STATIC_SAT_DATES) expect(d.test_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("imports nothing", () => {
    const source = readFileSync(new URL("./sat-dates-static.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toMatch(/\brequire\(|\bimport\(/);
  });
});
