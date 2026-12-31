// Deleting a person who runs a school: refused while someone there would be left with no admin.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return {
    untypedAdmin: () => ({
      from: (table: string) => memorySupabase(t.tables).client.from(table),
      rpc: async () => ({ error: null }),
      storage: { from: () => ({ list: async () => ({ data: [], error: null }) }) },
    }),
  };
});
vi.mock("@/lib/recordings/erase", () => ({ removeRecordings: vi.fn() }));
vi.mock("@/lib/score-reports/store", () => ({ BUCKET: "score-reports" }));
vi.mock("@/lib/scholarship/storage", () => ({ getPrivateFileStore: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { deleteUser: vi.fn() } }),
}));
import { erasePerson } from "./erase";

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "");
  t.tables = {
    users: [{ id: "dana", clerk_id: "c_dana", role: "parent" }],
    score_reports: [],
    scholarship_claims: [],
    school_members: [
      { school_id: "s1", user_id: "dana", role: "admin" },
      { school_id: "s1", user_id: "ray", role: "teacher" },
    ],
    school_seats: [],
  };
});

it("waits for another admin while a teacher or a student is there", async () => {
  await expect(erasePerson("dana")).rejects.toThrow(/only admin/);
  t.tables.school_members[1].role = "admin";
  expect(await erasePerson("dana")).toEqual({ signInGone: true });
  t.tables.school_members.pop();
  t.tables.school_seats = [{ id: "seat", school_id: "s1", removed_at: null }];
  await expect(erasePerson("dana")).rejects.toThrow(/only admin/);
});

it("goes on for a teacher, and for a school nobody else uses", async () => {
  t.tables.school_members.pop();
  expect(await erasePerson("dana")).toEqual({ signInGone: true });
  t.tables.school_members[0].role = "teacher";
  expect(await erasePerson("dana")).toEqual({ signInGone: true });
});
