// A tutor plan's dates reach the access rule from the stored row (supabasePlanDataSource().subscriptions): a
// first payment that was refused has no days more, a renewal that failed has three.
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { isSubscriptionActive, supabasePlanDataSource } from "./resolve";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    throw new Error("tests pass a fake client");
  },
}));

const row = {
  user_id: "tutor_1",
  plan_id: "tutor-affiliate",
  status: "past_due",
  current_period_end: "2027-02-10T15:00:00.000Z",
  stripe_subscription_id: "sub_1",
};

/** Answers with only the columns that were asked for, as the database does. */
async function read(stored: Record<string, unknown>) {
  let asked: string[] = [];
  const query = {
    select(columns: string) {
      asked = columns.split(",").map((c) => c.trim());
      return query;
    },
    in: () => query,
    order: () => query,
    range: async () => ({
      data: [Object.fromEntries(asked.map((c) => [c, stored[c]]))],
      error: null,
    }),
  };
  const db = { from: () => query } as unknown as SupabaseClient;
  const [sub] = await supabasePlanDataSource(db).subscriptions(["tutor_1"]);
  return sub;
}

const nextDay = new Date("2027-01-11T15:00:00.000Z");

describe("a tutor plan read from the database", () => {
  it("has no days more when a card without free days is refused at the start", async () => {
    const sub = await read({
      ...row,
      created_at: "2027-01-10T15:00:00.000Z",
      trial_end: "2027-01-10T15:00:05.000Z",
    });
    expect(sub.createdAt).toBe("2027-01-10T15:00:00.000Z");
    expect(sub.trialEnd).toBe("2027-01-10T15:00:05.000Z");
    expect(isSubscriptionActive(sub, nextDay)).toBe(false);
  });

  it("keeps its three days when a renewal fails, or the payment after the free days", async () => {
    const free = await read({
      ...row,
      created_at: "2026-12-27T15:00:00.000Z",
      trial_end: "2027-01-10T15:00:00.000Z",
    });
    expect(isSubscriptionActive(free, nextDay)).toBe(true);
    const older = await read({ ...row, created_at: "2026-11-10T15:00:00.000Z", trial_end: null });
    expect(isSubscriptionActive(older, nextDay)).toBe(true);
    expect(isSubscriptionActive(older, new Date("2027-01-14T15:00:00.000Z"))).toBe(false);
  });
});
