// The portal's reads bank a student's unpaid run coins only on the student's own load: an admin
// viewing as the student, a parent and a summary write nothing (coin follow-ups, 2026-12-05).
// Invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const pay = vi.hoisted(() => vi.fn(async () => 0));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const db = memorySupabase({}).client;
  return { createAdminClient: () => db };
});
const owes = vi.hoisted(() => ({ is: true }));
vi.mock("@/lib/play/server/unpaid-coins", () => ({
  payUnpaidRunCoins: pay,
  owesCoins: () => owes.is,
}));
// an admin whose question counts never come
const adminCounts = vi.hoisted(() => ({ is: true }));
vi.mock("@/lib/generator/admin", () => ({
  generatedAdminView: async (
    limit: (counts: Promise<null>) => Promise<unknown>
  ): Promise<unknown> =>
    adminCounts.is ? { counts: await limit(new Promise<null>(() => undefined)) } : null,
}));

import { ADMIN_COUNTS_WAIT_MS, PAY_WAIT_MS, adminView, startPortalReads, within } from "./load";

beforeEach(() => pay.mockClear());

describe("unpaid run coins on a portal load", () => {
  it("are banked on the student's own load, before the balance is read", async () => {
    await startPortalReads("user_invented_student", Date.now(), true).rewards;
    expect(pay).toHaveBeenCalledWith("user_invented_student");
  });

  it("are not looked for again when the runs already read owe nothing", async () => {
    owes.is = false;
    await startPortalReads("user_invented_student", Date.now(), true).rewards;
    expect(pay).not.toHaveBeenCalled();
    owes.is = true;
  });

  it("never hold the page longer than PAY_WAIT_MS: the balance is read and the banking runs on", async () => {
    vi.useFakeTimers();
    try {
      pay.mockImplementationOnce(() => new Promise<number>(() => undefined));
      let done = false;
      const rewards = startPortalReads("user_invented_student", Date.now(), true).rewards.then(
        () => (done = true)
      );
      await vi.advanceTimersByTimeAsync(PAY_WAIT_MS - 1);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await rewards;
      expect(done).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("are left alone when the load is not the student's own (an admin viewing as them)", async () => {
    await startPortalReads("user_invented_student", Date.now(), false).rewards;
    await startPortalReads("user_invented_student").rewards;
    expect(pay).not.toHaveBeenCalled();
  });
});

describe("the admin's view on a portal load", () => {
  it("keeps the admin an admin when the counts are slow: counts null after ADMIN_COUNTS_WAIT_MS", async () => {
    vi.useFakeTimers();
    try {
      adminCounts.is = true;
      const view = adminView();
      await vi.advanceTimersByTimeAsync(ADMIN_COUNTS_WAIT_MS);
      await expect(view).resolves.toEqual({ counts: null });
    } finally {
      vi.useRealTimers();
    }
  });

  it("is null for a student", async () => {
    adminCounts.is = false;
    await expect(adminView()).resolves.toBeNull();
    adminCounts.is = true;
  });
});

describe("within", () => {
  it("hands back the step's answer when it is in time", async () => {
    await expect(within(Promise.resolve(7), 50, 0)).resolves.toBe(7);
  });

  it("goes on with the late answer when the step fails, never throwing", async () => {
    await expect(within(Promise.reject(new Error("database down")), 50, null)).resolves.toBe(null);
  });

  it("goes on with the late answer when the step is slow", async () => {
    vi.useFakeTimers();
    try {
      const answer = within(new Promise<string>(() => undefined), 100, "late");
      await vi.advanceTimersByTimeAsync(100);
      await expect(answer).resolves.toBe("late");
    } finally {
      vi.useRealTimers();
    }
  });
});
