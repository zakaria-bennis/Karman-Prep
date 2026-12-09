import { beforeEach, describe, expect, it, vi } from "vitest";

// the sat_dates table, as the check reads it
let table: string[] = [];
let broken = false;
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        gt: async (_column: string, day: string) =>
          broken
            ? { data: null, error: { message: "down" } }
            : {
                data: table.filter((d) => d > day).map((test_date) => ({ test_date })),
                error: null,
              },
      }),
    }),
  }),
}));

import { savedTestDateProblem, testDateChoices } from "./sat-date-check";

const at = (iso: string) => new Date(iso);

describe("the check every saved test date passes", () => {
  beforeEach(() => {
    table = ["2026-12-05", "2027-03-06", "2027-05-01", "2027-09-25"];
    broken = false;
  });

  it("on a failed table read, checks against College Board's static list", async () => {
    broken = true;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const now = at("2026-12-08T18:00:00Z");
    // a static date still saves; a date only the table had is refused; a passed one still is
    await expect(savedTestDateProblem("sat", "2027-03-06", now)).resolves.toBeNull();
    await expect(savedTestDateProblem("sat", "2027-09-25", now)).resolves.toBe(
      "Pick one of the SAT dates in the list."
    );
    await expect(savedTestDateProblem("sat", "2026-12-05", now)).resolves.toBe(
      "That date has already passed."
    );
  });

  it("offers a page exactly what it accepts: every listed date saves, the day before the first does not", async () => {
    for (const iso of ["2027-03-05T18:00:00Z", "2027-03-06T06:30:00Z", "2027-03-07T05:30:00Z"]) {
      const now = at(iso);
      const { satDates, firstDay, lastDay } = await testDateChoices(now);
      for (const d of satDates)
        await expect(savedTestDateProblem("sat", d, now)).resolves.toBeNull();
      await expect(savedTestDateProblem("psat", firstDay, now)).resolves.toBeNull();
      await expect(savedTestDateProblem("psat", lastDay, now)).resolves.toBeNull();
      const dayBefore = new Date(Date.parse(`${firstDay}T12:00:00Z`) - 864e5)
        .toISOString()
        .slice(0, 10);
      await expect(savedTestDateProblem("psat", dayBefore, now)).resolves.toBe(
        "That date has already passed."
      );
    }
    // on the SAT day (00:30 Central) the list no longer has it, and the PSAT field starts the next day
    const day = await testDateChoices(at("2027-03-06T06:30:00Z"));
    expect(day.satDates).not.toContain("2027-03-06");
    expect(day.firstDay).toBe("2027-03-07");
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
