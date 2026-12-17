// The public pages that start a calendar from "today" take it from the one clock in Central
// (src/lib/dates/test-day.ts). From 6 pm Central the UTC day is already tomorrow: the call form then
// treated tomorrow as today, dropped tomorrow's hours before the current time and opened two days on
// (found in the website sweep, 2026-12-09).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const PAGES = ["call/page.tsx", "private-tutoring/page.tsx", "reserve/welcome/page.tsx"];

describe("today on the public pages", () => {
  it.each(PAGES)("%s reads today in Central, not the UTC day", (page) => {
    const src = readFileSync(join(__dirname, page), "utf8");
    expect(src).toContain("centralDay()");
    expect(src).not.toMatch(/toISOString\(\)\.slice\(0, 10\)/);
  });
});
