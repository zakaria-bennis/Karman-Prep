import { afterEach, beforeEach, expect, it, vi } from "vitest";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ limit: () => ({ abortSignal: read }) }) }),
  }),
}));

beforeEach(() => {
  vi.resetModules();
  read.mockReset();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const ask = async () => (await (await import("./route")).GET()).status;

it("is up when the database answers, and asks it once in 15 seconds", async () => {
  read.mockResolvedValue({ error: null });
  expect([await ask(), await ask()]).toEqual([200, 200]);
  expect(read).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(16_000);
  read.mockResolvedValue({ error: { message: "down" } });
  expect(await ask()).toBe(503);
});

it("is down when the database cannot be reached at all", async () => {
  read.mockRejectedValue(new Error("no connection"));
  expect(await ask()).toBe(503);
});
