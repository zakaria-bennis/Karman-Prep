// Reads that must not stop short: a long chat keeps its newest messages, and every parent's email time is
// found however many parents there are.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import type { UntypedAdmin } from "@/lib/school/db";
import { readDailyEmailTimes } from "./daily-email-settings";
import { loadFamilyThread } from "./messages";

type Row = Record<string, unknown>;
/** A table read as the database reads it: filtered, ordered, cut. `asked` keeps each list of ids. */
function table(rows: Row[], asked: unknown[][] = []) {
  let out = rows;
  const q = {
    select: () => q,
    eq: () => q,
    in: (c: string, ids: unknown[]) => {
      asked.push(ids);
      out = out.filter((r) => ids.includes(r[c]));
      return q;
    },
    order: (c: string, { ascending }: { ascending: boolean }) => {
      const way = ascending ? 1 : -1;
      out = [...out].sort((a, b) => String(a[c]).localeCompare(String(b[c])) * way);
      return q;
    },
    limit: (n: number) => ((out = out.slice(0, n)), q),
    then: (done: (r: unknown) => unknown) => Promise.resolve({ data: out, error: null }).then(done),
  };
  return { from: () => q } as unknown as UntypedAdmin;
}

describe("a family's chat with Karman", () => {
  it("past 200 messages shows the newest, oldest first", async () => {
    const at = (i: number) => new Date(Date.UTC(2026, 11, 1) + i * 60_000).toISOString();
    const rows = Array.from({ length: 205 }, (_, i) => ({
      ...{ id: `m${i}`, author_role: "parent", kind: "message", body: `${i}`, created_at: at(i) },
    }));
    const thread = await loadFamilyThread("mom", "kid", table(rows));
    expect(thread).toHaveLength(200);
    expect([thread[0].id, thread.at(-1)!.id]).toEqual(["m5", "m204"]);
  });
});

describe("the evening email's times", () => {
  it("are read in lists short enough to ask for, and every parent's is found", async () => {
    const ids = Array.from({ length: 250 }, (_, i) => `p${i}`);
    const asked: unknown[][] = [];
    const rows = ids.map((id) => ({ parent_user_id: id, daily_email_time: null }));
    // a fresh table for each read, as the database has
    const db = { from: () => table(rows, asked).from("parent_email_settings") };
    const times = await readDailyEmailTimes(ids, db as unknown as UntypedAdmin);
    expect(times.size).toBe(250);
    expect(Math.max(...asked.map((a) => a.length))).toBeLessThanOrEqual(100);
  });
});
