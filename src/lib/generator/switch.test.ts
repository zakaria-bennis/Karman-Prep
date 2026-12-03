// The generated-question switches count as OFF whenever they cannot be read: nothing generated is
// released by accident, and serve-time generation makes nothing.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  rows: {} as Record<string, boolean>,
  fail: false,
  upserts: [] as Record<string, unknown>[],
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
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
});

describe("generated-question switches", () => {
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
