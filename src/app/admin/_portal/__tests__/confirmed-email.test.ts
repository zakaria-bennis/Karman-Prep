// Linking a family and adding a student to a class go only by an email confirmed on the account,
// so a typed but unconfirmed address gives nobody a child's work or a class place. The database is a
// recording fake (no network); Clerk is a stand-in that says which accounts have a confirmed email.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({
  admin: true,
  ops: [] as FakeOp[],
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
}));

vi.mock("@/lib/classes/tell", () => ({ tellPlaced: vi.fn(), tellClassDay: vi.fn() }));
vi.mock("@/lib/classes/tell-tutor", () => ({
  tellTutorChanged: vi.fn(),
  tellTutorClosed: vi.fn(),
  tellTutorGiven: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const told = vi.hoisted(() => vi.fn());
const or = vi.hoisted(() => vi.fn());
vi.mock("next/server", () => ({ after: (work: () => unknown) => void work() }));
vi.mock("@/lib/workshops/called-off", () => ({ tellCalledOff: told }));
const welcomed = vi.hoisted(() => vi.fn());
vi.mock("@/lib/mail/welcome-team", () => ({ welcomeTeam: welcomed }));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!db.admin) throw new AdminRequiredError("Admin role required");
      return { clerkId: "admin_clerk", userId: "11111111-1111-4111-8111-111111111111" };
    },
    adminOrNull: async () => (db.admin ? { clerkId: "admin_clerk", userId: "x" } : null),
  };
});
vi.mock("@/lib/admin/portal/db", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    adb: () => {
      const f = fakeSupabase((op) => db.answer(op));
      const from = (t: string) => {
        const c = f.client.from(t) as Record<string, unknown>;
        // the few filters the fake does not know: record them and keep chaining
        for (const k of ["not", "gte", "lte", "neq", "range"]) c[k] = () => c;
        c.or = (text: string) => (or(text), c);
        return c;
      };
      db.ops = f.ops;
      return { from };
    },
    rows: async (q: PromiseLike<{ data: unknown }>) => {
      const r = await q;
      return Array.isArray(r.data) ? r.data : [];
    },
    fullName: (u: { first_name?: string | null } | null) => u?.first_name ?? "Someone",
    namesApart: () => new Map(),
  };
});
vi.mock("@/lib/admin/money/snapshot", () => ({
  takeRevenueSnapshot: async () => ({ ok: true, mrr: 0 }),
}));

/** Whose email Clerk has confirmed: by account. Null: Clerk does not answer. */
const clerk = vi.hoisted(() => ({ confirmed: {} as Record<string, string> | null }));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({
    users: {
      getUser: async (id: string) => {
        if (!clerk.confirmed) throw new Error("Clerk is away");
        const yes = clerk.confirmed[id];
        return {
          primaryEmailAddressId: "e1",
          emailAddresses: [
            {
              id: "e1",
              emailAddress: yes ?? "typed@example.com",
              verification: { status: yes ? "verified" : "unverified" },
            },
          ],
        };
      },
    },
  }),
}));

import { linkFamily } from "../../people/actions";
import { addByEmail } from "../../cohorts/class-actions";

const U1 = "22222222-2222-4222-8222-222222222222";
const U2 = "33333333-3333-4333-8333-333333333333";
const C1 = "44444444-4444-4444-8444-444444444444";

beforeEach(() => {
  db.admin = true;
  db.ops = [];
  clerk.confirmed = {};
});

describe("a confirmed email is required", () => {
  it("linkFamily links only accounts whose emails are confirmed, on both sides", async () => {
    const people = [
      { id: U1, role: "parent", email: "mom@example.com", clerk_id: "c-mom" },
      { id: U2, role: "student", email: "kid@example.com", clerk_id: "c-kid" },
    ];
    db.answer = (op) =>
      op.table === "users"
        ? { data: people[op.filters.some(([, c]) => c === "email") ? 1 : 0] }
        : {};
    const link = () => linkFamily({ userId: U1, email: "kid@example.com", told: U2 });
    const both = { "c-mom": "mom@example.com", "c-kid": "kid@example.com" };
    for (const [confirmed, who] of [
      [{ "c-mom": both["c-mom"] }, "kid@example.com"],
      [{ "c-kid": both["c-kid"] }, "mom@example.com"],
      [null, "kid@example.com"],
    ] as const) {
      clerk.confirmed = confirmed;
      expect(await link()).toEqual({
        ok: false,
        error: expect.stringContaining(`${who} is not confirmed`),
      });
      expect(db.ops.filter((o) => o.action === "insert")).toEqual([]);
    }
    clerk.confirmed = both;
    expect(await link()).toEqual({ ok: true, message: expect.stringContaining("is linked to") });
  });

  it("addByEmail places nobody whose email is not confirmed", async () => {
    clerk.confirmed = {};
    db.answer = () => ({ data: { id: U2, clerk_id: "c-kid" } });
    expect(await addByEmail({ cohortId: C1, email: "kid@example.com" })).toEqual({
      ok: false,
      error: expect.stringContaining("not confirmed"),
    });
    expect(db.ops.filter((o) => o.action !== "select")).toEqual([]);
  });
});
