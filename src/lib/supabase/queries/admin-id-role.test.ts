// The chat's account lookup: id and role come from ONE read of the users row. Invented ids only.
import { describe, expect, it, vi } from "vitest";

const reads = vi.hoisted(() => ({ selects: [] as string[], row: null as unknown }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: (columns: string) => {
        reads.selects.push(`${table}:${columns}`);
        return { eq: () => ({ maybeSingle: async () => ({ data: reads.row, error: null }) }) };
      },
    }),
  }),
}));
import { fetchUserIdAndRole } from "./admin";

describe("fetchUserIdAndRole", () => {
  it("reads the caller's id and role together, once", async () => {
    reads.row = { id: "00000000-0000-4000-8000-000000000001", role: "student" };
    expect(await fetchUserIdAndRole("user_invented_a")).toEqual({
      id: "00000000-0000-4000-8000-000000000001",
      role: "student",
    });
    expect(reads.selects).toEqual(["users:id, role, email"]);
  });

  it("is null for an account that was deleted", async () => {
    reads.row = { id: "u", role: "student", email: "x@deleted.invalid" };
    expect(await fetchUserIdAndRole("user_invented_c")).toBeNull();
  });

  it("is null for a Clerk user never synced", async () => {
    reads.row = null;
    expect(await fetchUserIdAndRole("user_invented_b")).toBeNull();
  });
});
