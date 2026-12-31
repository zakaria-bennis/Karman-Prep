// An account deleted in Clerk: its private calendar address stops answering, and its parent links end. In-memory database, made-up ids.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn() }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
const alert = vi.hoisted(() => vi.fn());
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: alert }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
const told = vi.hoisted(() => vi.fn());
vi.mock("@/lib/account/deleted-told", () => ({
  whoToTell: async (id: string) => ({ studentId: id }),
  tellDeleted: told,
}));
import { closeClerkUser } from "./clerk-sync";

beforeEach(() => vi.clearAllMocks());
const lines = (n = 0) => (alert.mock.calls[n][2] as { lines: string[] }).lines.join(" ");

it("only the closed account's calendar address and parent links go", async () => {
  t.tables = {
    users: [{ id: "u1", clerk_id: "c1", role: "parent", email: "p@example.com" }],
    subscriptions: [],
    calendar_feed_tokens: [
      { user_id: "u1", token: "one" },
      { user_id: "u2", token: "two" },
    ],
    parent_student_links: [
      { parent_user_id: "u1", student_user_id: "kid" },
      { parent_user_id: "u2", student_user_id: "kid" },
    ],
  };
  await closeClerkUser("c1");
  expect(t.tables.calendar_feed_tokens).toEqual([{ user_id: "u2", token: "two" }]);
  expect(told).toHaveBeenCalledWith({ studentId: "u1" }, false);
  expect(t.tables.parent_student_links).toEqual([{ parent_user_id: "u2", student_user_id: "kid" }]);
});

it("tells the founder when a school is left with nobody to run it", async () => {
  t.tables = {
    users: [{ id: "u1", clerk_id: "c1", role: "tutor", email: "t@example.com" }],
    school_members: [
      { school_id: "s1", user_id: "u1", role: "admin" },
      { school_id: "s1", user_id: "u2", role: "teacher" },
    ],
  };
  await closeClerkUser("c1");
  t.tables.school_members[1].role = "admin";
  await closeClerkUser("c1");
  expect(lines(0)).toContain("only admin");
  expect(lines(1)).not.toContain("only admin");
});
