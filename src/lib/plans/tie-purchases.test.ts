// (f) A package with no end of its own is tied to the SAT the moment a date still ahead is saved, so
// nothing follows the student's dates forever: a Private package with no end, and a Cohort whose own
// SAT is not known. A Cohort with its own SAT, and anything that already has an end, are left alone.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  grants: [] as { id: string; plan_id: string; source_ref: string | null; starts_at: string }[],
  seatDays: {} as Record<string, string>,
  updates: [] as { values: unknown; ids: string[] }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("./supabase-source", () => ({
  supabasePlanDataSource: () => ({
    cohortSats: async () => ({ classDays: [], seatDays: m.seatDays }),
  }),
}));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      let update: unknown = null;
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        update: (values: unknown) => ((update = values), chain),
        in: (_k: string, ids: string[]) => (m.updates.push({ values: update, ids }), chain),
        then: (done: (r: { data: unknown; error: null }) => unknown) =>
          done({ data: update ? null : m.grants, error: null }),
      };
      return chain;
    },
  }),
}));

const { tieOpenPurchases } = await import("./tie-purchases");

beforeEach(() => {
  m.grants = [];
  m.seatDays = {};
  m.updates = [];
});

describe("(f) tying open-ended packages to the saved SAT", () => {
  it("ties a Private package and a Cohort with no SAT of its own to the end of that SAT day", async () => {
    m.grants = [
      { id: "g1", plan_id: "private-10", source_ref: "cs_1", starts_at: "2026-12-01T00:00:00Z" },
      { id: "g2", plan_id: "cohort", source_ref: "cs_2", starts_at: "2026-12-01T00:00:00Z" },
    ];
    expect(await tieOpenPurchases("user_kid", "2027-03-13")).toEqual(["g1", "g2"]);
    expect(m.updates).toEqual([
      { values: { expires_at: "2027-03-14T12:00:00.000Z" }, ids: ["g1", "g2"] },
    ]);
  });

  it("leaves a Cohort that ends with its own SAT", async () => {
    m.grants = [
      { id: "g2", plan_id: "cohort", source_ref: "cs_2", starts_at: "2026-12-01T00:00:00Z" },
    ];
    m.seatDays = { cs_2: "2027-03-13" };
    expect(await tieOpenPurchases("user_kid", "2027-06-05")).toEqual([]);
    expect(m.updates).toEqual([]);
  });

  it("writes nothing when every package already has an end", async () => {
    expect(await tieOpenPurchases("user_kid", "2027-03-13")).toEqual([]);
    expect(m.updates).toEqual([]);
  });
});
