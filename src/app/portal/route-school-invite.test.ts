// A teacher invited to a school, signing in for the first time, goes to the school portal (where the
// invite is checked against their verified email and becomes a membership). Only a brand-new account
// follows an invite: an established student or a paying account keeps its own portal. The stand-in
// database applies each query's filters to its rows, so a revoked, taken or expired invite counts for
// nothing, as it does in Postgres.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "clerk_1" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id }),
}));

type Row = Record<string, unknown>;
const db = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, dropped: 0 }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const tests: ((r: Row) => boolean)[] = [];
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = (c: string, v: unknown) => (tests.push((r) => r[c] === v), q);
      q.is = (c: string, v: unknown) => (tests.push((r) => (r[c] ?? null) === v), q);
      q.gt = (c: string, v: string) => (tests.push((r) => String(r[c]) > v), q);
      q.ilike = (c: string, v: string) => (
        tests.push((r) => String(r[c]).toLowerCase() === v.replace(/\\(.)/g, "$1").toLowerCase()),
        q
      );
      const rows = () => (db.tables[table] ?? []).filter((r) => tests.every((t) => t(r)));
      q.maybeSingle = async () => ({ data: rows()[0] ?? null, error: null });
      q.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve(
          table === "school_members" && db.dropped-- > 0
            ? { count: null, error: { message: "fetch failed" } }
            : { count: rows().length, error: null }
        ).then(ok);
      return q;
    },
  }),
}));

import { GET as portal } from "./route";

const where = async () =>
  new URL(
    (await portal(new NextRequest("https://karmanprep.com/portal"))).headers.get("location") ?? ""
  ).pathname;

const FUTURE = "2999-01-01T00:00:00Z";
const PAST = "2000-01-01T00:00:00Z";
const user = (extra: Row = {}): Row => ({
  id: "u1",
  clerk_id: "clerk_1",
  role: "student",
  email: "New.Teacher@school.org",
  onboarding_completed_at: null,
  ...extra,
});
const invite = (extra: Row = {}): Row => ({
  id: "inv1",
  email: "new.teacher@school.org",
  accepted_at: null,
  revoked_at: null,
  expires_at: FUTURE,
  ...extra,
});

beforeEach(() => {
  db.dropped = 0;
  db.tables = {
    users: [user()],
    school_members: [],
    school_invites: [],
    plan_grants: [],
    subscriptions: [],
  };
});

describe("a brand-new account with an open school invite", () => {
  it("goes to the school portal before its membership exists", async () => {
    db.tables.school_invites = [invite()];
    expect(await where()).toBe("/school");
  });

  it("does not move for a revoked, taken or expired invite", async () => {
    for (const bad of [{ revoked_at: PAST }, { accepted_at: PAST }, { expires_at: PAST }]) {
      db.tables.school_invites = [invite(bad)];
      expect(await where()).toBe("/dashboard/student");
    }
  });

  it("does not move for an invite to someone else's email", async () => {
    db.tables.school_invites = [invite({ email: "other@school.org" })];
    expect(await where()).toBe("/dashboard/student");
  });
});

describe("an established account keeps its own portal", () => {
  beforeEach(() => {
    db.tables.school_invites = [invite()];
  });

  it("a student who finished onboarding", async () => {
    db.tables.users = [user({ onboarding_completed_at: PAST })];
    expect(await where()).toBe("/dashboard/student");
  });

  it("an account with a plan grant or a subscription", async () => {
    db.tables.plan_grants = [{ user_id: "clerk_1", revoked_at: null }];
    expect(await where()).toBe("/dashboard/student");
    db.tables.plan_grants = [];
    db.tables.subscriptions = [{ user_id: "clerk_1" }];
    expect(await where()).toBe("/dashboard/student");
  });

  it("a parent or a tutor", async () => {
    db.tables.users = [user({ role: "parent" })];
    expect(await where()).toBe("/dashboard/parent");
    db.tables.users = [user({ role: "tutor" })];
    expect(await where()).toBe("/tutor");
  });
});

describe("a member", () => {
  it("goes to the school portal", async () => {
    db.tables.school_members = [{ user_id: "u1" }];
    expect(await where()).toBe("/school");
  });

  it("goes there too when the first read of it is dropped", async () => {
    db.tables.school_members = [{ user_id: "u1" }];
    db.dropped = 1;
    expect(await where()).toBe("/school");
  });
});
