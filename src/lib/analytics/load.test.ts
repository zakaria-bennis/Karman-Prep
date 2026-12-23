import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ events: [] as Record<string, unknown>[], count: {} as unknown }));
vi.mock("./server", () => ({ ANALYTICS_TABLE: "analytics_events", pruneOldEvents: vi.fn() }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => {
    const q: Record<string, unknown> = {};
    for (const k of ["select", "gte", "order"]) q[k] = () => q;
    q.range = async (from: number, to: number) => ({
      data: t.events.slice(from, to + 1),
      error: null,
    });
    return { from: () => q, rpc: async () => t.count };
  },
}));

import { loadVisits } from "./load";

const now = new Date("2026-11-12T18:00:00Z");
const visit = (at: string, user: string) => ({
  occurred_at: at,
  user_id: user,
  anonymous_id: null,
  session_id: null,
  surface: "site",
  path: "/",
  name: "page_view",
  props: null,
});

beforeEach(() => {
  t.events = [];
  t.count = { data: { daily: { "2026-11-12": 4 }, students: 9, visitors: 20 }, error: null };
});

describe("loadVisits", () => {
  it("gives a day with nobody a zero, and the database's own totals", async () => {
    const v = await loadVisits(3, now);
    expect(v.daily).toEqual([
      { day: "2026-11-10", students: 0 },
      { day: "2026-11-11", students: 0 },
      { day: "2026-11-12", students: 4 },
    ]);
    expect(v).toMatchObject({ students: 9, visitors: 20 });
  });

  it("counts every event past the first thousand, inside the days only", async () => {
    t.events = Array.from({ length: 1500 }, (_, i) => visit("2026-11-12T12:00:00Z", `u${i}`));
    t.events.push(visit("2026-11-09T12:00:00Z", "early"));
    expect((await loadVisits(3, now)).funnel[0].reached).toBe(1500);
  });

  it("fails when the people could not be counted, never shows zero", async () => {
    t.count = { data: null, error: { message: "down" } };
    await expect(loadVisits(3, now)).rejects.toThrow(/down/);
  });
});
