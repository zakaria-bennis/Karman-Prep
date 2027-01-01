// What became of the account an application opened: still a tutor's, closed since, or none at all.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  decided: null as { name: string } | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  const from = (table: string) => {
    const q = memorySupabase(t.tables).client.from(table) as unknown as {
      eq: (c: string, v: string) => unknown;
      select: (c: string) => unknown;
    };
    const select = q.select.bind(q);
    // emails here are kept in small letters, and the pattern has none of the marks that stand for any letter
    q.select = (columns) =>
      Object.assign(select(columns) as typeof q, {
        ilike: (c: string, v: string) => q.eq(c, v.toLowerCase()),
      });
    return q;
  };
  return { untypedAdmin: () => ({ from }) };
});
vi.mock("./store", async (real) => ({
  ...(await real<typeof import("./store")>()),
  decide: async () => t.decided,
}));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: vi.fn() }));
vi.mock("@/lib/mail/again", () => ({ sendOnce: vi.fn() }));
vi.mock("@/lib/mail/tutor", () => ({ applicationAccepted: vi.fn(), applicationDeclined: vi.fn() }));
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "" }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ userId: "admin" }),
}));
import { decideApplication } from "@/app/admin/applications/actions";
import { openedAccount } from "./store";

const ID = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  t.tables = {
    tutor_applications: [
      { id: ID, email: "Dana@x.co", account_opened_at: "2027-01-02", account_user_id: "u1" },
    ],
    users: [{ id: "u1", email: "dana@x.co", role: "tutor", erased_at: null }],
  };
});
const why = async () => {
  const r = await decideApplication({ id: ID, status: "declined" });
  return r.ok ? null : r.error;
};

it("says they opened their tutor account only while it is one", async () => {
  expect(await openedAccount(ID)).toBe("tutor");
  expect(await why()).toMatch(/already opened their tutor account/);
  t.tables.users[0].role = "student";
  expect(await openedAccount(ID)).toBe("closed");
  expect(await why()).toMatch(/closed already/);
  t.tables.tutor_applications[0].account_opened_at = null;
  expect(await openedAccount(ID)).toBe(null);
  expect(await why()).toMatch(/changed since/);
});

it("finds an account by its email when the application does not name it", async () => {
  t.tables.tutor_applications[0].account_user_id = null;
  expect(await openedAccount(ID)).toBe("tutor");
  t.tables.users = [];
  expect(await openedAccount(ID)).toBe("closed");
});
