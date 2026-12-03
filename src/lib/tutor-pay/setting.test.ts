// The approval setting counts as ON whenever it cannot be read, so pay never moves unapproved by
// accident; only a saved "false" turns it off.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  answer: { data: null as unknown, error: null as unknown },
  throws: false,
  upserts: [] as Record<string, unknown>[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      if (db.throws) throw new Error("down");
      const c: Record<string, unknown> = {};
      c.select = () => c;
      c.eq = () => c;
      c.maybeSingle = async () => db.answer;
      c.upsert = async (row: Record<string, unknown>) => (db.upserts.push(row), { error: null });
      return c;
    },
  }),
}));

import { payNeedsApproval, setPayNeedsApproval } from "./setting";

beforeEach(() => {
  db.answer = { data: null, error: null };
  db.throws = false;
  db.upserts = [];
});

describe("payNeedsApproval", () => {
  it("is on when the row is missing, unreadable or the database is down", async () => {
    expect(await payNeedsApproval()).toBe(true);
    db.answer = { data: null, error: { message: "no table" } };
    expect(await payNeedsApproval()).toBe(true);
    db.throws = true;
    expect(await payNeedsApproval()).toBe(true);
  });

  it("follows the saved value", async () => {
    db.answer = { data: { needs_approval: true }, error: null };
    expect(await payNeedsApproval()).toBe(true);
    db.answer = { data: { needs_approval: false }, error: null };
    expect(await payNeedsApproval()).toBe(false);
  });

  it("saves the one row with who changed it", async () => {
    await setPayNeedsApproval(false, "admin-1");
    expect(db.upserts[0]).toMatchObject({ id: true, needs_approval: false, updated_by: "admin-1" });
  });
});
