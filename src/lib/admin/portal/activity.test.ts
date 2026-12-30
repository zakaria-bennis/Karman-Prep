import { expect, it, vi } from "vitest";

/** What he marked done stays done, however long ago and however many there are. */
const m = vi.hoisted(() => ({ log: [] as { subject: string; at: string }[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const k of ["select", "eq", "order"]) q[k] = () => q;
      // the database hands over a thousand rows at the most
      q.range = async (a: number, b: number) => ({
        data: m.log.slice(a, Math.min(b + 1, a + 1000)),
        error: null,
      });
      return q;
    },
  }),
}));

import { settledAt } from "./activity";

it("reads every one, the newest for each thing", async () => {
  m.log = Array.from({ length: 2500 }, (_, i) => ({
    subject: `call:${i % 2400}`,
    at: new Date(Date.parse("2026-01-01T00:00:00Z") + i * 3_600_000).toISOString(),
  }));
  const done = await settledAt();
  expect(done.size).toBe(2400);
  expect(done.get("call:2399")).toBe(m.log[2399].at);
  expect(done.get("call:5")).toBe(m.log[2405].at);
});
