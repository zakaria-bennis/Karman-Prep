// An account deleted in Clerk: its private calendar address stops answering, and its parent links end. In-memory database, made-up ids.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]>, down: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn() }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () => {
      if (t.down)
        return {
          from: (n: string) =>
            n === t.down
              ? {
                  delete: () => {
                    throw new Error("down");
                  },
                }
              : memorySupabase(t.tables).client.from(n),
        };
      return memorySupabase(t.tables).client;
    },
  };
});
const alert = vi.hoisted(() => vi.fn());
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: alert }));
const subscriptions = vi.hoisted(() => ({
  retrieve: vi.fn(async (id: string) => ({ id, metadata: {} })),
  update: vi.fn(async () => ({})),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: { subscriptions } }));
const told = vi.hoisted(() => vi.fn());
const payers = vi.hoisted(() => ({ list: [] as { id: string }[] }));
vi.mock("@/lib/account/deleted-told", () => ({
  whoToTell: async (id: string) => ({ studentId: id, payers: payers.list }),
  tellDeleted: told,
}));
import { closeClerkUser } from "./clerk-sync";

beforeEach(() => {
  vi.clearAllMocks();
  t.down = "";
  payers.list = [];
});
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
  expect(told).toHaveBeenCalledWith({ studentId: "u1", payers: [] }, false);
  expect(t.tables.parent_student_links).toEqual([{ parent_user_id: "u2", student_user_id: "kid" }]);
});

it("no email by the clock goes to an account that is gone", async () => {
  const student = { id: "u1", clerk_id: "c1", role: "student", email: "s@example.com" };
  t.tables = { users: [student], subscriptions: [] };
  await closeClerkUser("c1");
  expect(t.tables.mail_stops[0].mails).toContain("closed");
  expect(t.tables.student_email_settings[0].daily_email).toBe(false);
  expect(t.tables.session_reminder_stops).toHaveLength(1);
});

it("a student who leaves is gone from a parent's portal, and stays with the one who pays", async () => {
  const both = () => [
    { parent_user_id: "mom", student_user_id: "u1" },
    { parent_user_id: "dad", student_user_id: "u1" },
    { parent_user_id: "mom", student_user_id: "brother" },
  ];
  const student = { id: "u1", clerk_id: "c1", role: "student", email: "s@example.com" };
  t.tables = { users: [student], subscriptions: [], parent_student_links: both() };
  await closeClerkUser("c1");
  expect(t.tables.parent_student_links).toEqual([both()[2]]);
  payers.list = [{ id: "dad" }];
  t.tables.parent_student_links = both();
  await closeClerkUser("c1");
  expect(t.tables.parent_student_links).toEqual([both()[1], both()[2]]);
});

it("closes a parent's open invites, leaves the seats that name them, and tells the founder each time it is asked", async () => {
  const open = { accepted_at: null, declined_at: null, revoked_at: null };
  t.tables = {
    users: [{ id: "u1", clerk_id: "c1", role: "parent", email: "p@example.com" }],
    subscriptions: [],
    parent_student_links: [{ parent_user_id: "u1", student_user_id: "kid" }],
    parent_invites: [
      { id: "a", claimed_by_user_id: "u1", ...open },
      { id: "b", claimed_by_user_id: "u2", ...open },
      { id: "c", claimed_by_user_id: "u1", ...open, accepted_at: "2026-12-01T00:00:00Z" },
    ],
    student_invites: [
      { id: "d", parent_user_id: "u1", student_label: "Maya", ...open },
      { id: "e", parent_user_id: "u2", student_label: "Sam", ...open },
    ],
    seat_reservations: [
      { id: "s1", parent_clerk_ids: ["c1", "c2"] },
      { id: "s2", parent_clerk_ids: ["c2"] },
    ],
  };
  await closeClerkUser("c1");
  // Clerk sends it again: the links are gone by now, and the line stays
  await closeClerkUser("c1");
  const closed = (table: string) =>
    t.tables[table].filter((r) => r.revoked_at !== null).map((r) => r.id);
  expect([closed("parent_invites"), closed("student_invites")]).toEqual([["a"], ["d"]]);
  expect(t.tables.student_invites.map((r) => r.student_label)).toEqual([null, "Sam"]);
  // deleting their data later finds the seat by this
  expect(t.tables.seat_reservations.map((r) => r.parent_clerk_ids)).toEqual([["c1", "c2"], ["c2"]]);
  for (const n of [0, 1]) expect(lines(n)).toContain("no longer connected to any student");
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
  expect(lines(0)).not.toContain("connected to any student");
});

it("ends a renewing plan first, and does the rest when Stripe does not answer", async () => {
  const plan = {
    user_id: "c1",
    plan_id: "pro",
    stripe_subscription_id: "sub_1",
    status: "active",
    cancel_at_period_end: false,
  };
  t.tables = {
    users: [{ id: "u1", clerk_id: "c1", role: "parent", email: "p@example.com" }],
    subscriptions: [plan],
    parent_student_links: [{ parent_user_id: "u1", student_user_id: "kid" }],
  };
  t.down = "calendar_feed_tokens";
  await expect(closeClerkUser("c1")).rejects.toThrow("down");
  expect(subscriptions.update).toHaveBeenCalledWith("sub_1", { cancel_at_period_end: true });
  t.down = "";
  subscriptions.update.mockRejectedValueOnce(new Error("Stripe is away"));
  await expect(closeClerkUser("c1")).rejects.toThrow("Stripe is away");
  expect(t.tables.parent_student_links).toEqual([]);
  // the founder hears once it is all done
  expect(alert).not.toHaveBeenCalled();
  await closeClerkUser("c1");
  expect(lines()).toContain("never renew: pro");
});
