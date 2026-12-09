import { beforeEach, describe, expect, it, vi } from "vitest";

// the sat_dates table, as the check reads it
let table: string[] = [];
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        gt: async (_column: string, day: string) => ({
          data: table.filter((d) => d > day).map((test_date) => ({ test_date })),
        }),
      }),
    }),
  }),
}));

import { savedTestDateProblem } from "./sat-date-check";

const at = (iso: string) => new Date(iso);

describe("the check every saved test date passes", () => {
  beforeEach(() => {
    table = ["2026-12-05", "2027-03-06", "2027-05-01", "2027-09-25"];
  });

  it("saves an SAT date through the day before, until midnight Central", () => {
    return Promise.all([
      expect(
        savedTestDateProblem("sat", "2027-03-06", at("2027-03-05T18:00:00Z"))
      ).resolves.toBeNull(),
      // Mar 5, 23:30 CST
      expect(
        savedTestDateProblem("sat", "2027-03-06", at("2027-03-06T05:30:00Z"))
      ).resolves.toBeNull(),
    ]);
  });

  it("refuses the test day itself from 00:30 Central, and a date that has passed", async () => {
    await expect(
      savedTestDateProblem("sat", "2027-03-06", at("2027-03-06T06:30:00Z"))
    ).resolves.toBe("That date has already passed.");
    await expect(
      savedTestDateProblem("sat", "2026-12-05", at("2026-12-08T18:00:00Z"))
    ).resolves.toBe("That date has already passed.");
  });

  it("takes an SAT date only from College Board's list (the table, or the static list)", async () => {
    const now = at("2026-12-08T18:00:00Z");
    // only in the table
    await expect(savedTestDateProblem("sat", "2027-09-25", now)).resolves.toBeNull();
    // only in the static list
    await expect(savedTestDateProblem("sat", "2027-06-05", now)).resolves.toBeNull();
    // in neither (the old guess a week off)
    await expect(savedTestDateProblem("sat", "2027-03-13", now)).resolves.toMatch(/SAT dates/);
  });

  it("takes any PSAT day after today, and no date at all", async () => {
    const now = at("2026-12-08T18:00:00Z");
    await expect(savedTestDateProblem("psat", "2026-12-09", now)).resolves.toBeNull();
    await expect(savedTestDateProblem("psat", "2026-12-08", now)).resolves.toMatch(/passed/);
    await expect(savedTestDateProblem("sat", null, now)).resolves.toBeNull();
  });
});
