// The generated-question switches count as OFF whenever they cannot be read: nothing generated is
// released by accident, and serve-time generation makes nothing.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  rows: {} as Record<string, boolean>,
  fail: false,
  upserts: [] as Record<string, unknown>[],
  rpcs: [] as string[],
  rpcError: null as null | { message: string },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    rpc: async (name: string) => (db.rpcs.push(name), { error: db.rpcError }),
    from: () => {
      if (db.fail) throw new Error("down");
      let key = "";
      const c: Record<string, unknown> = {};
      c.select = () => c;
      c.eq = (_k: string, v: string) => ((key = v), c);
      c.maybeSingle = async () =>
        key in db.rows
          ? { data: { on_value: db.rows[key] }, error: null }
          : { data: null, error: null };
      c.upsert = async (row: Record<string, unknown>) => (db.upserts.push(row), { error: null });
      return c;
    },
  }),
}));

beforeEach(() => {
  db.rows = {};
  db.fail = false;
  db.upserts = [];
  db.rpcs = [];
  db.rpcError = null;
});

describe("generated-question switches", () => {
  it("refills the Daily 10 cache when the release switch flips, and keeps the switch if that fails", async () => {
    const s = await import("./switch");
    await s.setGradedShown(true, "admin_1");
    expect(db.rpcs).toEqual(["refresh_daily_candidates"]);
    db.rpcError = { message: "timed out" };
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(s.setGradedShown(false, "admin_1")).resolves.toBeUndefined();
    expect(db.upserts).toHaveLength(2);
    expect(quiet).toHaveBeenCalled();
    quiet.mockRestore();
  });

  it("are off when missing or unreadable", async () => {
    const s = await import("./switch");
    expect(await s.gradedShown()).toBe(false);
    expect(await s.onDemandOn()).toBe(false);
    db.fail = true;
    expect(await s.gradedShown()).toBe(false);
    expect(await s.onDemandOn()).toBe(false);
  });

  it("read each key on its own", async () => {
    db.rows = { show_graded_generated: true, generate_on_demand: false };
    const s = await import("./switch");
    expect(await s.gradedShown()).toBe(true);
    expect(await s.onDemandOn()).toBe(false);
  });

  it("saves only the release switch, with who changed it", async () => {
    const s = await import("./switch");
    await s.setGradedShown(true, "admin_1");
    expect(db.upserts[0]).toMatchObject({
      key: "show_graded_generated",
      on_value: true,
      updated_by: "admin_1",
    });
  });

  it("reads the saved value at once, never a stale copy", async () => {
    const s = await import("./switch");
    expect(await s.gradedShown()).toBe(false);
    db.rows = { show_graded_generated: true };
    expect(await s.gradedShown()).toBe(true);
  });
});
