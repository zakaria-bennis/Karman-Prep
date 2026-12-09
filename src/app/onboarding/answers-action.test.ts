import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The sign-up answers kept on the account, on and around the SAT day (Central).
const updates = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({ endKeptPlans: async () => [] }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_1" }) }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => {} }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id, isImpersonating: false }),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { role: "student", sat_test_date: null } }),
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
