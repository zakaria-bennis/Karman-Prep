// Several SAT dates (part D-5): only College Board's dates still ahead are accepted, the nearest is
// saved as users.sat_test_date through the one writer, the test day's date stays next through its day,
// and once the next date is behind the student the following chosen one becomes next.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  saved: null as string | null,
  rows: [] as { test_date: string; user_id?: string }[],
  /** what a users read with .in() returns (the nightly roll) */
  users: [] as { id: string; clerk_id: string; sat_test_date: string | null }[],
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
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        gte: () => chain,
        in: () => chain,
        then: (done: (r: { data: unknown; error: null }) => unknown) =>
          done({ data: table === "users" ? m.users : m.rows, error: null }),
        maybeSingle: async () => ({
          data: table === "users" ? { id: "u1", sat_test_date: m.saved } : null,
          error: null,
        }),
      };
      return chain;
    },
  }),
}));

const { nextSatDateOnLoad, rollNextSatDate, rollPassedSatDates, saveSatDates } =
  await import("./sat-dates");
const DEC_1 = new Date("2026-12-01T18:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  m.saved = null;
  m.rows = [];
  m.users = [];
});

describe("the nightly roll", () => {
  it("moves on only the students whose next SAT is behind them", async () => {
    const DEC_6 = new Date("2026-12-06T18:00:00Z");
    m.saved = "2026-12-05";
    m.rows = [
      { test_date: "2027-03-06", user_id: "u1" },
      { test_date: "2027-03-06", user_id: "u2" },
    ];
    m.users = [
      { id: "u1", clerk_id: "user_done", sat_test_date: "2026-12-05" },
      { id: "u2", clerk_id: "user_ahead", sat_test_date: "2027-03-06" },
    ];
    expect(await rollPassedSatDates(DEC_6)).toBe(1);
    expect(m.saveSatDate).toHaveBeenCalledOnce();
    // (h) a one-date save: it adds and moves next, and removes no date
    expect(m.saveSatDate).toHaveBeenCalledWith("user_done", {
      testType: "sat",
      testDate: "2027-03-06",
      source: "student",
    });
  });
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

describe("the student's own portal, opened after their test day", () => {
  const row = (sat_test_date: string | null) => ({ id: "u1", sat_test_date });

  it("already has the following date they chose, and it is saved", async () => {
    m.saved = "2026-12-05";
    m.rows = [{ test_date: "2026-12-05" }, { test_date: "2027-03-06" }];
    const DEC_8 = new Date("2026-12-08T18:00:00Z");
    expect(await nextSatDateOnLoad("user_kid", row("2026-12-05"), DEC_8)).toBe("2027-03-06");
    expect(m.saveSatDate).toHaveBeenCalledOnce();
  });

  it("keeps the saved date through the evening of the test day, in Central", async () => {
    m.saved = "2026-12-05";
    m.rows = [{ test_date: "2027-03-06" }];
    const late = new Date("2026-12-06T05:30:00Z");
    expect(await nextSatDateOnLoad("user_kid", row("2026-12-05"), late)).toBeNull();
    expect(m.saveSatDate).not.toHaveBeenCalled();
  });

  it("changes nothing with no later date, or no account yet", async () => {
    m.saved = "2026-12-05";
    const DEC_8 = new Date("2026-12-08T18:00:00Z");
    expect(await nextSatDateOnLoad("user_kid", row("2026-12-05"), DEC_8)).toBeNull();
    expect(await nextSatDateOnLoad("user_kid", null, DEC_8)).toBeNull();
    expect(m.saveSatDate).not.toHaveBeenCalled();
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
    });
  });

  it("turns a date once listed a week off into the real one, shown once and saved", async () => {
    m.saved = "2027-03-13";
    m.rows = [{ test_date: "2027-03-13" }, { test_date: "2027-03-06" }];
    const r = await rollNextSatDate("user_kid", "u1", DEC_1);
    expect(r).toEqual({ chosen: ["2027-03-06"], next: "2027-03-06" });
    expect(m.saveSatDate).toHaveBeenCalledWith("user_kid", {
      testType: "sat",
      testDate: "2027-03-06",
      source: "student",
    });
  });

  it("changes nothing while the saved date is still ahead", async () => {
    m.saved = "2027-03-06";
    m.rows = [{ test_date: "2027-03-06" }, { test_date: "2027-05-01" }];
    await rollNextSatDate("user_kid", "u1", DEC_1);
    expect(m.saveSatDate).not.toHaveBeenCalled();
  });
});
