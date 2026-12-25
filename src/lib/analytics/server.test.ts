import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const from = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from }) }));

import { insertRows, pruneOldEvents, trackServer } from "./server";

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
  const insert = vi.fn(async () => ({ error: null }));
  beforeEach(() => {
    from.mockReset().mockReturnValue({
      insert,
      delete: () => ({ lt: async () => ({ error: null }) }),
    });
    insert.mockClear();
  });
  afterEach(() => void vi.unstubAllEnvs());

  it("are written by the site", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await insertRows([row])).toBe(true);
    expect(insert).toHaveBeenCalledWith([row]);
  });

  it("are neither written nor cleaned up by a test copy", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(await insertRows([row])).toBe(true);
    await trackServer("paid" as never, "user_1");
    await pruneOldEvents(Date.now());
    expect(from).not.toHaveBeenCalled();
  });
});
