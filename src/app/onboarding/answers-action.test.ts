import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The sign-up answers kept on the account, on and around the SAT day (Central).
const updates = vi.hoisted(() => [] as Record<string, unknown>[]);
/** The account as it stands before the answers are kept. */
const account = vi.hoisted(() => ({
  row: { id: "u1", role: "student", sat_test_date: null, goal_sat_score: null } as Record<
    string,
    unknown
  >,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({ endKeptPlans: async () => [] }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_1" }) }));
const prefs = vi.hoisted(() => [] as unknown[]);
vi.mock("@/lib/portal/own-student", () => ({
  mergePrefs: async (id: string, patch: unknown) => (prefs.push([id, patch]), { ok: true }),
}));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => {} }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id, isImpersonating: false }),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: account.row }),
        }),
      }),
      update: (patch: Record<string, unknown>) => ({
        eq: () => ({
          // the one writer of the date asks for the account's id back (save-sat-date.ts)
          select: async () => (updates.push(patch), { data: [], error: null }),
          then: (ok: (v: unknown) => unknown) =>
            (updates.push(patch), Promise.resolve({ error: null })).then(ok),
        }),
      }),
    }),
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        gt: async (_c: string, day: string) => ({
          data: ["2027-03-06", "2027-05-01"]
            .filter((d) => d > day)
            .map((test_date) => ({ test_date })),
          error: null,
        }),
      }),
    }),
  }),
}));

import { saveAnswersAction } from "./answers-action";

describe("the sign-up answers on the SAT day", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    updates.length = 0;
    account.row = { id: "u1", role: "student", sat_test_date: null, goal_sat_score: null };
  });
  afterEach(() => vi.useRealTimers());

  it("keeps the date the day before, at 23:30 Central", async () => {
    vi.setSystemTime(new Date("2027-03-06T05:30:00Z"));
    expect(await saveAnswersAction({ satDate: "2027-03-06", goal: "" })).toEqual({ ok: true });
    expect(updates).toEqual([{ sat_test_date: "2027-03-06", test_type: "sat" }]);
  });

  it("does not keep it on the day itself, from 00:30 Central; the goal is still kept", async () => {
    vi.setSystemTime(new Date("2027-03-06T06:30:00Z"));
    expect(await saveAnswersAction({ satDate: "2027-03-06", goal: "1400" })).toEqual({ ok: true });
    expect(updates).toEqual([{ goal_sat_score: 1400 }]);
  });
});

describe("an account that has answered before (sent here by mistake)", () => {
  beforeEach(() => {
    updates.length = 0;
  });

  it("keeps the goal it already has", async () => {
    account.row = { role: "student", sat_test_date: "2027-05-01", goal_sat_score: 1500 };
    expect(await saveAnswersAction({ satDate: "2027-03-06", goal: "1200" })).toEqual({ ok: true });
    expect(updates).toEqual([]);
  });

  it("a new account still keeps its first goal", async () => {
    account.row = { role: "student", sat_test_date: "2027-05-01", goal_sat_score: null };
    expect(await saveAnswersAction({ satDate: "", goal: "1400" })).toEqual({ ok: true });
    expect(updates).toEqual([{ goal_sat_score: 1400 }]);
  });
});

describe("the classes", () => {
  it("go with the account, and an unknown one is refused whole", async () => {
    account.row = { id: "u1", role: "student", sat_test_date: null, goal_sat_score: null };
    prefs.length = 0;
    const classes = { math: "ap_calculus_bc", english: "ap_language" };
    expect(await saveAnswersAction({ satDate: "", goal: "", classes })).toEqual({ ok: true });
    expect(prefs).toEqual([["u1", { classes }]]);
    const odd = { math: "wizardry", english: null };
    expect(await saveAnswersAction({ satDate: "", goal: "", classes: odd })).toEqual({ ok: false });
    expect(await saveAnswersAction({ satDate: "", goal: "", classes: null })).toEqual({ ok: true });
    expect(prefs).toHaveLength(1);
  });
});
