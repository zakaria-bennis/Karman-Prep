import { beforeEach, describe, expect, it, vi } from "vitest";

const tables: Record<string, { data: unknown; error: unknown }> = {};
let userId: string | null = "user_1";
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId }) }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (name: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        is: () => q,
        limit: async () => tables[name],
        maybeSingle: async () => tables[name],
      };
      return q;
    },
  }),
}));
import { GET } from "./route";

const ask = async () => {
  const r = await GET();
  return [r.status, await r.json()];
};

describe("GET /api/consent/school", () => {
  beforeEach(() => {
    userId = "user_1";
    tables.users = { data: { id: "1" }, error: null };
    tables.school_seats = { data: [], error: null };
    tables.school_members = { data: [], error: null };
  });
  it("says no for a visitor and for a family's own student", async () => {
    expect(await ask()).toEqual([200, { school: false }]);
    userId = null;
    expect(await ask()).toEqual([200, { school: false }]);
  });
  it("says yes for a student with a school seat and for school staff", async () => {
    tables.school_seats.data = [{ id: "s" }];
    expect(await ask()).toEqual([200, { school: true }]);
    tables.school_seats.data = [];
    tables.school_members.data = [{ user_id: "1" }];
    expect(await ask()).toEqual([200, { school: true }]);
  });
  it("answers with an error, never with no, when the database does not", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    tables.school_seats = { data: null, error: new Error("down") };
    expect((await ask())[0]).toBe(503);
  });
});
