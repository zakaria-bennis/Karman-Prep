import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const from = vi.hoisted(() => vi.fn());
const rpc = vi.hoisted(() => vi.fn(async (_name: string, _args: unknown) => ({ error: null })));
const asked = vi.hoisted(() => ({
  cookie: undefined as string | undefined,
  gpc: null as string | null,
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from, rpc }) }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => (asked.cookie ? { value: asked.cookie } : undefined) }),
  headers: async () => ({ get: (k: string) => (k === "sec-gpc" ? asked.gpc : null) }),
}));

import { pruneOldEvents, record, retentionCutoff, trackServer } from "./server";

const row = {
  occurred_at: "2026-12-25T12:00:00.000Z",
  user_id: "user_1",
  anonymous_id: null,
  session_id: null,
  surface: "server" as const,
  path: null,
  name: "paid" as const,
  props: {},
};

describe("analytics rows", () => {
  beforeEach(() => {
    from.mockReset().mockReturnValue({
      delete: () => ({ lt: async () => ({ error: null }) }),
    });
    rpc.mockClear();
    asked.cookie = undefined;
    asked.gpc = null;
  });
  afterEach(() => void vi.unstubAllEnvs());

  it("are written by the site", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await record("user_1", [row])).toBe(true);
    expect(rpc).toHaveBeenCalledWith("analytics_record", {
      p_user: "user_1",
      p_rows: [row],
      p_counts: [],
    });
  });

  it("are not written for someone who said no", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await trackServer("test_started", "user_1");
    expect(rpc).toHaveBeenCalledTimes(1);
    asked.cookie = "no";
    await trackServer("test_started", "user_1");
    asked.cookie = undefined;
    asked.gpc = "1";
    await trackServer("test_started", "user_1");
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it("are cleaned up only once they are 13 months old: the first run leaves every younger one", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const now = new Date("2026-12-31T09:00:00Z");
    // the first row the table could hold (its migration, 2026-11-12), and rows either side of the limit
    const stored = ["2025-11-29", "2025-12-01", "2026-09-30", "2026-11-12", "2026-12-30"];
    let limit = "";
    from.mockReturnValue({
      delete: () => ({
        lt: async (_column: string, before: string) => {
          limit = before;
          return { error: null };
        },
      }),
    });
    await pruneOldEvents(now.getTime());
    expect(from).toHaveBeenCalledExactlyOnceWith("analytics_events");
    expect(stored.filter((day) => `${day}T12:00:00.000Z` < limit)).toEqual(["2025-11-29"]);
  });

  it.each([
    ["2026-12-31T00:00:00Z", "2025-11-30T00:00:00.000Z"],
    ["2028-03-31T00:00:00Z", "2027-02-28T00:00:00.000Z"],
    ["2027-01-15T10:00:00Z", "2025-12-15T10:00:00.000Z"],
  ])("on %s are kept from %s", (now, from13) => {
    expect(retentionCutoff(new Date(now)).toISOString()).toBe(from13);
  });

  it("are neither written nor cleaned up by a test copy", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(await record(null, [row])).toBe(true);
    await trackServer("paid" as never, "user_1");
    await pruneOldEvents(Date.now());
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
});
