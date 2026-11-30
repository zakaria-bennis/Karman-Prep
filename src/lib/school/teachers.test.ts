// The Teachers page lists only invites that can still be taken up: not accepted, not revoked and not
// expired (school invites expire after 14 days, review finding S6).
import { describe, expect, it, vi } from "vitest";

const seen = vi.hoisted(() => ({ filters: [] as Array<[string, string, unknown]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      for (const k of ["eq", "is", "gt"])
        chain[k] = (col: string, v: unknown) => (seen.filters.push([k, col, v]), chain);
      chain.order = async () => ({ data: [], error: null });
      return chain;
    },
  }),
}));

import { loadInvites } from "./teachers";

describe("loadInvites", () => {
  it("leaves out expired invites", async () => {
    await loadInvites("school-1");
    const gt = seen.filters.find(([k, col]) => k === "gt" && col === "expires_at");
    expect(gt).toBeDefined();
    expect(Math.abs(Date.parse(String(gt![2])) - Date.now())).toBeLessThan(5_000);
  });
});
