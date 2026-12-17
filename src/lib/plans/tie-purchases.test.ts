// When a passed SAT date is replaced, that SAT ends every package with no end of its own that started
// before the SAT day began (Central midnight, the sale rule). A package paid on or after that moment
// is for the next SAT and is left alone; so is a Cohort with its own SAT, and anything with an end.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  grants: [] as {
    id: string;
    plan_id: string;
    source_ref: string | null;
    starts_at: string;
    expires_at: string | null;
  }[],
  seatDays: {} as Record<string, string>,
  writes: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("./supabase-source", () => ({
  supabasePlanDataSource: () => ({
    cohortSats: async () => ({ classDays: [], seatDays: m.seatDays }),
  }),
}));
// a small plan_grants table: the read keeps rows with no end; the write sets the end on those ids
// that still have none
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: () => {
      let update: { expires_at: string } | null = null;
      let ids: string[] = [];
      const chain: Record<string, unknown> = {
        select: () => chain,
        eq: () => chain,
        is: () => chain,
        update: (values: { expires_at: string }) => ((update = values), chain),
        in: (_k: string, v: string[]) => ((ids = v), chain),
        then: (done: (r: { data: unknown; error: null }) => unknown) => {
          if (update) {
            for (const g of m.grants)
              if (ids.includes(g.id) && g.expires_at === null) {
                g.expires_at = update.expires_at;
                m.writes++;
              }
            return done({ data: null, error: null });
          }
          return done({ data: m.grants.filter((g) => g.expires_at === null), error: null });
        },
      };
      return chain;
    },
  }),
}));

const { tiePassedSat } = await import("./tie-purchases");
const DEC_5_END = "2026-12-06T12:00:00.000Z";
const grant = (id: string, plan_id: string, starts_at: string) => ({
  id,
  plan_id,
  source_ref: `cs_${id}`,
  starts_at,
  expires_at: null as string | null,
});

beforeEach(() => {
  m.grants = [];
  m.seatDays = {};
  m.writes = 0;
});

describe("ending packages at a passed SAT", () => {
  it("ends a package bought before the SAT, and a Cohort with no SAT of its own, at that SAT", async () => {
    m.grants = [
      grant("g1", "private-10", "2026-11-20T15:00:00Z"),
      grant("g2", "cohort", "2026-11-20T15:00:00Z"),
    ];
    expect(await tiePassedSat("user_kid", "2026-12-05")).toEqual(["g1", "g2"]);
    expect(m.grants.map((g) => g.expires_at)).toEqual([DEC_5_END, DEC_5_END]);
  });

  it("leaves a payment made on the SAT day itself to follow the next date (the sale rule)", async () => {
    // 6 am Central on Saturday Dec 5: the sale for Dec 5 had closed at midnight Central
    m.grants = [grant("late", "private-10", "2026-12-05T12:00:00Z")];
    expect(await tiePassedSat("user_kid", "2026-12-05")).toEqual([]);
    expect(m.grants[0].expires_at).toBeNull();
  });

  it("leaves a Cohort that ends with its own SAT", async () => {
    m.grants = [grant("g2", "cohort", "2026-11-20T15:00:00Z")];
    m.seatDays = { cs_g2: "2027-03-13" };
    expect(await tiePassedSat("user_kid", "2026-12-05")).toEqual([]);
  });

  it("twice is the same as once", async () => {
    m.grants = [grant("g1", "private-10", "2026-11-20T15:00:00Z")];
    await tiePassedSat("user_kid", "2026-12-05");
    expect(await tiePassedSat("user_kid", "2026-12-05")).toEqual([]);
    expect(m.grants[0].expires_at).toBe(DEC_5_END);
    expect(m.writes).toBe(1);
  });
});
