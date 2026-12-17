// Several SAT dates (part D-5): only College Board's dates still ahead are accepted, the nearest is
// saved as users.sat_test_date through the one writer, the test day's date stays next through its day,
// and once the next date is behind the student the following chosen one becomes next.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  saved: null as string | null,
  rows: [] as { test_date: string }[],
  saveSatDate: vi.fn(async () => ({ ok: true as const, ended: [] })),
  keepTestDate: vi.fn(async () => undefined),
  problem: vi.fn(async (_t: string, d: string) =>
    ["2027-03-06", "2027-05-01", "2027-06-05"].includes(d) ? null : "Pick an SAT date."
  ),
}));

vi.mock("server-only", () => ({}));
vi.mock("./save-sat-date", () => ({ saveSatDate: m.saveSatDate, keepTestDate: m.keepTestDate }));
vi.mock("@/lib/onboarding/sat-date-check", () => ({ savedTestDateProblem: m.problem }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        is: async () => ({ data: m.rows, error: null }),
        maybeSingle: async () => ({
          data: table === "users" ? { id: "u1", sat_test_date: m.saved } : null,
          error: null,
        }),
      };
      return chain;
    },
  }),
}));

const { rollNextSatDate, saveSatDates } = await import("./sat-dates");
const DEC_1 = new Date("2026-12-01T18:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  m.saved = null;
  m.rows = [];
});

describe("saving several dates", () => {
  it("saves the nearest as the next date, with the whole list", async () => {
    const r = await saveSatDates("user_kid", ["2027-05-01", "2027-03-06"], DEC_1);
    expect(r).toEqual({ ok: true, chosen: ["2027-03-06", "2027-05-01"], next: "2027-03-06" });
    expect(m.saveSatDate).toHaveBeenCalledWith("user_kid", {
      testType: "sat",
      testDate: "2027-03-06",
      source: "student",
      chosen: ["2027-03-06", "2027-05-01"],
    });
  });

  it("refuses a passed date and a date that is not an SAT date, and saves nothing", async () => {
    expect(await saveSatDates("user_kid", ["2026-11-07"], DEC_1)).toMatchObject({
      ok: false,
      why: "passed",
    });
    expect(await saveSatDates("user_kid", ["2027-04-01"], DEC_1)).toMatchObject({
      ok: false,
      why: "invalid",
    });
    expect(m.saveSatDate).not.toHaveBeenCalled();
  });

  it("keeps the test day's date next through its day, changing only the list", async () => {
    m.saved = "2026-12-05";
    const r = await saveSatDates("user_kid", ["2027-03-06"], new Date("2026-12-05T18:00:00Z"));
    expect(r).toEqual({ ok: true, chosen: ["2026-12-05", "2027-03-06"], next: "2026-12-05" });
    expect(m.saveSatDate).not.toHaveBeenCalled();
    expect(m.keepTestDate).toHaveBeenCalledWith(expect.anything(), "u1", "2026-12-05", "student", [
      "2027-03-06",
      "2026-12-05",
    ]);
  });
});

describe("the next date moves on", () => {
  it("makes the following chosen date next once the saved one is behind the student", async () => {
    m.saved = "2026-12-05";
    m.rows = [{ test_date: "2026-12-05" }, { test_date: "2027-03-06" }];
    const r = await rollNextSatDate("user_kid", "u1", new Date("2026-12-08T18:00:00Z"));
    expect(r).toEqual({ chosen: ["2027-03-06"], next: "2027-03-06" });
    expect(m.saveSatDate).toHaveBeenCalledWith("user_kid", {
      testType: "sat",
      testDate: "2027-03-06",
      source: "student",
      chosen: ["2027-03-06"],
    });
  });

  it("changes nothing while the saved date is still ahead", async () => {
    m.saved = "2027-03-06";
    m.rows = [{ test_date: "2027-03-06" }, { test_date: "2027-05-01" }];
    await rollNextSatDate("user_kid", "u1", DEC_1);
    expect(m.saveSatDate).not.toHaveBeenCalled();
  });
});
