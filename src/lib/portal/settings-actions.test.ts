import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The signed-in student's row and what each save wrote. */
const m = vi.hoisted(() => ({
  saved: "2027-03-06" as string | null,
  writes: [] as Record<string, unknown>[],
  endPlans: vi.fn(async (_clerkId: string) => [] as string[]),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn() }));
vi.mock("@/lib/onboarding/sat-date-check", () => ({ savedTestDateProblem: async () => null }));
vi.mock("@/lib/checkout/package-rules", () => ({ endKeptPlans: m.endPlans }));
vi.mock("@/lib/billing-portal/stripe", () => ({ appUrl: () => "http://localhost" }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
const fakeDb = vi.hoisted(() => () => ({
  from: () => {
    const q = {
      select: () => q,
      eq: () => q,
      maybeSingle: async () => ({ data: { sat_test_date: m.saved }, error: null }),
      update: (row: Record<string, unknown>) => ({
        // the one writer of the date asks for the account's id back (save-sat-date.ts)
        eq: () => ({ select: async () => (m.writes.push(row), { data: [], error: null }) }),
      }),
    };
    return q;
  },
}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: fakeDb }));
vi.mock("./own-student", () => ({
  ownStudent: async () => ({ ok: true, student: { id: "uuid-1", clerkId: "user_1" } }),
  viewedStudent: vi.fn(),
  mergePrefs: vi.fn(),
  portalDb: fakeDb,
}));

import { actionSaveName, actionSaveTest } from "./settings-actions";

beforeEach(() => {
  m.saved = "2027-03-06";
  m.writes = [];
  m.endPlans.mockClear();
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

describe("saving the SAT date (review, 2026-12-08)", () => {
  it("never clears a date whose SAT day has begun: that would reopen an ended purchase", async () => {
    vi.setSystemTime(new Date("2027-03-06T06:30:00Z")); // 00:30 Central on the SAT day
    const r = await actionSaveTest({ testType: "sat", testDate: null });
    expect(r).toEqual({ ok: false, error: "Pick SAT or PSAT, and a date." });
    vi.setSystemTime(new Date("2027-03-20T18:00:00Z")); // two weeks after
    expect((await actionSaveTest({ testType: "sat", testDate: null })).ok).toBe(false);
    expect(m.writes).toEqual([]);
  });

  it("clears a date still ahead, or no date at all", async () => {
    vi.setSystemTime(new Date("2027-03-06T05:30:00Z")); // 23:30 Central the evening before
    expect((await actionSaveTest({ testType: "sat", testDate: null })).ok).toBe(true);
    m.saved = null;
    expect((await actionSaveTest({ testType: "sat", testDate: null })).ok).toBe(true);
    expect(m.writes).toEqual([
      { test_type: "sat", sat_test_date: null },
      { test_type: "sat", sat_test_date: null },
    ]);
    expect(m.endPlans).not.toHaveBeenCalled();
  });

  it("ends a kept plan in the same save as a later date", async () => {
    vi.setSystemTime(new Date("2027-03-07T18:00:00Z"));
    const r = await actionSaveTest({ testType: "sat", testDate: "2027-05-01" });
    expect(r.ok).toBe(true);
    expect(m.writes).toEqual([{ test_type: "sat", sat_test_date: "2027-05-01" }]);
    expect(m.endPlans).toHaveBeenCalledExactlyOnceWith("user_1");
  });

  it("keeps the saved date when the kept plans cannot be read", async () => {
    vi.setSystemTime(new Date("2027-03-07T18:00:00Z"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.endPlans.mockRejectedValueOnce(new Error("Synthetic read failure"));
    expect((await actionSaveTest({ testType: "sat", testDate: "2027-05-01" })).ok).toBe(true);
    expect(m.writes).toHaveLength(1);
  });
});

describe("saving a name", () => {
  it("refuses a swear word or a slur with a kind line, and writes nothing", async () => {
    expect(await actionSaveName({ first: "Fuck", last: "Lopez" })).toEqual({
      ok: false,
      error: "Please use your real first name.",
    });
    expect(await actionSaveName({ first: "Maya", last: "Shit" })).toEqual({
      ok: false,
      error: "Please use your real last name.",
    });
    expect(m.writes).toEqual([]);
  });
});
