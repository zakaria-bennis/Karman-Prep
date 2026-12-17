import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The questionnaire's submit: its SAT date goes through the one writer (save-sat-date.ts), which
// checks it on the Central day, never clears a date whose SAT day has begun, and ends a plan a late
// package kept once a later date is saved. A finished questionnaire is never saved again.
const m = vi.hoisted(() => ({
  row: {} as Record<string, unknown>,
  updates: [] as Record<string, unknown>[],
  endKept: vi.fn(async (): Promise<string[]> => []),
}));
// a passed date replaced first ends the packages bought for it: its own tests are tie-purchases.test.ts
vi.mock("@/lib/plans/tie-purchases", () => ({ tiePassedSat: async () => [] }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "user_1" }) }));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  getActiveSubscription: async () => ({ tier: "small_group", planId: "cohort" }),
  getUserUuidByClerkId: async () => "uuid-1",
}));
vi.mock("@/lib/onboarding/placement", () => ({ assignTutorOneToOne: vi.fn() }));
vi.mock("@/lib/checkout/package-rules", () => ({ endKeptPlans: m.endKept }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) =>
      table === "sat_dates"
        ? {
            select: () => ({
              gt: async (_c: string, day: string) => ({
                data: ["2027-03-06", "2027-05-01"]
                  .filter((d) => d > day)
                  .map((test_date) => ({ test_date })),
                error: null,
              }),
            }),
          }
        : {
            select: () => ({
              eq: () => ({ maybeSingle: async () => ({ data: { ...m.row }, error: null }) }),
            }),
            update: (patch: Record<string, unknown>) => {
              const write = () => {
                m.updates.push(patch);
                Object.assign(m.row, patch);
              };
              return {
                // the one writer of the date asks for the account's id back (save-sat-date.ts)
                eq: () => ({
                  select: async () => (write(), { data: [], error: null }),
                  then: (ok: (v: unknown) => unknown) => (
                    write(),
                    Promise.resolve({ error: null }).then(ok)
                  ),
                }),
              };
            },
          },
  }),
}));

import { POST } from "./route";

const submit = (satTestDate: string | null) =>
  POST(
    new Request("http://test/api/onboarding/submit", {
      method: "POST",
      body: JSON.stringify({ testType: "sat", satTestDate, hsYear: "junior" }),
    }) as never
  );
const dateWrites = () => m.updates.filter((u) => "sat_test_date" in u);

beforeEach(() => {
  vi.useFakeTimers();
  m.row = { sat_test_date: null, onboarding_completed_at: null };
  m.updates = [];
  m.endKept.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("the questionnaire submit on the SAT day", () => {
  it("takes the date the day before, at 23:30 Central", async () => {
    vi.setSystemTime(new Date("2027-03-06T05:30:00Z"));
    expect((await submit("2027-03-06")).status).toBe(200);
    expect(m.row.sat_test_date).toBe("2027-03-06");
  });

  it("refuses it on the day itself, from 00:30 Central", async () => {
    vi.setSystemTime(new Date("2027-03-06T06:30:00Z"));
    const res = await submit("2027-03-06");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Pick an upcoming test date." });
    expect(dateWrites()).toEqual([]);
    // the next date still goes through
    expect((await submit("2027-05-01")).status).toBe(200);
  });
});

describe("a finished questionnaire", () => {
  it("is refused, and nothing is saved", async () => {
    vi.setSystemTime(new Date("2027-03-01T18:00:00Z"));
    m.row = { sat_test_date: "2027-03-06", onboarding_completed_at: "2027-02-01T00:00:00Z" };
    const res = await submit("2027-05-01");
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      ok: false,
      error: "You've already finished setting up. Open your portal.",
    });
    expect(m.updates).toEqual([]);
    expect(m.row.sat_test_date).toBe("2027-03-06");
    expect(m.endKept).not.toHaveBeenCalled();
  });
});

describe("the date it saves", () => {
  it("never clears a date whose SAT day has begun", async () => {
    vi.setSystemTime(new Date("2027-03-08T18:00:00Z"));
    m.row = { sat_test_date: "2027-03-06", onboarding_completed_at: null };
    const res = await submit(null);
    expect(res.status).toBe(400);
    expect(dateWrites()).toEqual([]);
    expect(m.row.sat_test_date).toBe("2027-03-06");
  });

  it("clears a date still ahead (not registered yet)", async () => {
    vi.setSystemTime(new Date("2027-03-01T18:00:00Z"));
    m.row = { sat_test_date: "2027-03-06", onboarding_completed_at: null };
    expect((await submit(null)).status).toBe(200);
    expect(m.row.sat_test_date).toBeNull();
    expect(m.endKept).not.toHaveBeenCalled();
  });

  it("changes a passed date to a later one, and ends a plan a late package kept", async () => {
    vi.setSystemTime(new Date("2027-03-08T18:00:00Z"));
    m.row = { sat_test_date: "2027-03-06", onboarding_completed_at: null };
    expect((await submit("2027-05-01")).status).toBe(200);
    expect(dateWrites()).toEqual([
      expect.objectContaining({ sat_test_date: "2027-05-01", test_type: "sat" }),
    ]);
    expect(m.endKept).toHaveBeenCalledWith("user_1");
  });
});
