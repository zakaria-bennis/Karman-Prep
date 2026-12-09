import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The questionnaire's submit on and around the SAT day: the date check runs on the Central day.
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "user_1" }) }));
vi.mock("@/lib/supabase/queries/bookings", () => ({
  // no plan: a date that passes the check then stops at 403, one that fails stops at 400 first
  getActiveSubscription: async () => null,
  getUserUuidByClerkId: async () => null,
}));
vi.mock("@/lib/onboarding/placement", () => ({ assignTutorOneToOne: vi.fn() }));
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

import { POST } from "./route";

const submit = (satTestDate: string) =>
  POST(
    new Request("http://test/api/onboarding/submit", {
      method: "POST",
      body: JSON.stringify({ testType: "sat", satTestDate, hsYear: "junior" }),
    }) as never
  );

describe("the questionnaire submit on the SAT day", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("takes the date the day before, at 23:30 Central", async () => {
    vi.setSystemTime(new Date("2027-03-06T05:30:00Z"));
    expect((await submit("2027-03-06")).status).toBe(403);
  });

  it("refuses it on the day itself, from 00:30 Central", async () => {
    vi.setSystemTime(new Date("2027-03-06T06:30:00Z"));
    const res = await submit("2027-03-06");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Pick an upcoming test date." });
    // the next date still goes through
    expect((await submit("2027-05-01")).status).toBe(403);
  });
});
