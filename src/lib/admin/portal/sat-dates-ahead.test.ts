import { describe, expect, it, vi } from "vitest";

// The sat_dates table, and the filter the page's query asks for.
const TABLE = ["2026-12-05", "2027-03-06", "2027-05-01"];
vi.mock("server-only", () => ({}));
vi.mock("@/lib/progress-glance/server", () => ({ loadScoreHistory: vi.fn() }));
vi.mock("./db", () => ({
  fullName: vi.fn(),
  rows: async (q: Promise<string[]>) => (await q).map((test_date) => ({ test_date })),
  adb: () => ({
    from: () => ({
      select: () => ({
        gt: (_c: string, day: string) => ({
          order: () => ({ limit: async () => TABLE.filter((d) => d > day) }),
        }),
      }),
    }),
  }),
}));

import { satDatesAhead } from "./classes";

// The admin "New class" picker: SAT dates still ahead in Central, never the test day itself.
describe("the SAT dates a new class can be tied to", () => {
  it("offers the date through the day before, until midnight Central", async () => {
    expect(await satDatesAhead(Date.parse("2026-12-05T05:30:00Z"))).toContain("2026-12-05"); // Dec 4, 23:30 CST
  });
  it("drops it on the test day itself, and once it has passed", async () => {
    expect(await satDatesAhead(Date.parse("2026-12-05T06:30:00Z"))).not.toContain("2026-12-05"); // Dec 5, 00:30 CST
    expect(await satDatesAhead(Date.parse("2026-12-08T18:00:00Z"))).toEqual([
      "2027-03-06",
      "2027-05-01",
    ]);
  });
});
