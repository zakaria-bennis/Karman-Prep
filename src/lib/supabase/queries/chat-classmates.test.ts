import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Classmates write to each other while the class is open to both of them.
const seats = vi.hoisted(() => ({ closed: new Set<string>(), fails: false }));
const members: Record<string, string[]> = { "u-ana": ["c1"], "u-ben": ["c1"], "u-cy": ["c2"] };

vi.mock("@/lib/plans/class-seat", () => ({
  hasClassSeat: vi.fn(),
  closedClassSeats: async (ids: string[]) => {
    if (seats.fails) throw new Error("not read");
    return new Set(ids.filter((id) => seats.closed.has(id)));
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      let user = "";
      let within: string[] = [];
      const rows = () =>
        table === "users"
          ? within.map((id) => ({ clerk_id: id.replace("u-", "clerk-") }))
          : (members[user] ?? [])
              .filter((c) => within.length === 0 || within.includes(c))
              .map((cohort_id) => ({ cohort_id }));
      const q = {
        select: () => q,
        eq: (_: string, v: string) => ((user = v), q),
        in: (_: string, v: string[]) => ((within = v), q),
        is: () => q,
        limit: () => q,
        then: (done: (r: unknown) => unknown) =>
          Promise.resolve({ data: rows(), error: null }).then(done),
      };
      return q;
    },
  }),
}));

import { findSharedCohort } from "./chat";

describe("findSharedCohort", () => {
  beforeEach(() => {
    seats.closed.clear();
    seats.fails = false;
  });
  it("names the class two students share", async () => {
    expect(await findSharedCohort("u-ana", "u-ben")).toBe("c1");
  });
  it("names none for students of two classes", async () => {
    expect(await findSharedCohort("u-ana", "u-cy")).toBeNull();
  });
  it.each(["clerk-ana", "clerk-ben"])("names none while the class is closed to %s", async (who) => {
    seats.closed.add(who);
    expect(await findSharedCohort("u-ana", "u-ben")).toBeNull();
  });
  it("names none when the seats cannot be read", async () => {
    seats.fails = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await findSharedCohort("u-ana", "u-ben")).toBeNull();
  });
});
