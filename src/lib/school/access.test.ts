// Who takes up a school invite: only the account's primary email, once Clerk has verified it; never
// an expired or revoked invite, never twice, and never while a Karman admin is only viewing as them.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const auth = { isImpersonating: false };
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: vi.fn(async () => ({ userId: "real_admin" })) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: vi.fn(async () => ({
    clerkId: "clerk_teacher",
    isImpersonating: auth.isImpersonating,
  })),
}));
const clerkUser = {
  primaryEmailAddressId: "e1",
  emailAddresses: [
    { id: "e1", emailAddress: "t@school.org", verification: { status: "verified" } },
  ],
};
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: vi.fn(async () => ({ users: { getUser: vi.fn(async () => clerkUser) } })),
}));

type Call = { table: string; op: string; filters: string[]; values?: unknown };
const calls: Call[] = [];
/** Answers by "table.op" (op is select unless a write was made); default: no rows. */
const answers: Record<string, { data: unknown; error: unknown }> = {};
function query(table: string) {
  const call: Call = { table, op: "select", filters: [] };
  calls.push(call);
  const q: Record<string, unknown> = {};
  for (const m of ["eq", "is", "gt", "lte", "ilike", "order", "limit"])
    q[m] = (col: string, val?: unknown) => {
      call.filters.push(`${m}:${col}:${String(val)}`);
      return q;
    };
  q.select = () => q;
  for (const op of ["insert", "update", "upsert", "delete"])
    q[op] = (values: unknown) => {
      call.op = op;
      call.values = values;
      return q;
    };
  const answer = () => answers[`${table}.${call.op}`] ?? { data: null, error: null };
  q.maybeSingle = async () => answer();
  q.then = (ok: (v: unknown) => unknown) => Promise.resolve(answer()).then(ok);
  return q;
}
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => ({ from: query }) }));

const { acceptInvite, loadSchoolContext, verifiedPrimaryEmail } = await import("./access");

const NOW = new Date("2026-11-30T12:00:00Z");
const INVITE = { id: "inv-1", school_id: "school-1", role: "teacher" };
const writes = () => calls.filter((c) => c.op !== "select");

beforeEach(() => {
  calls.length = 0;
  for (const k of Object.keys(answers)) delete answers[k];
  auth.isImpersonating = false;
  clerkUser.primaryEmailAddressId = "e1";
  clerkUser.emailAddresses[0].verification.status = "verified";
});

describe("the email an invite is matched on", () => {
  it("is the primary email only when it is verified", () => {
    expect(verifiedPrimaryEmail(clerkUser)).toBe("t@school.org");
    expect(
      verifiedPrimaryEmail({
        primaryEmailAddressId: "e2",
        emailAddresses: [
          { id: "e1", emailAddress: "first@x.org", verification: { status: "verified" } },
          { id: "e2", emailAddress: "primary@x.org", verification: { status: "unverified" } },
        ],
      })
    ).toBeNull();
    expect(
      verifiedPrimaryEmail({
        primaryEmailAddressId: "e2",
        emailAddresses: [
          { id: "e1", emailAddress: "first@x.org", verification: { status: "verified" } },
          { id: "e2", emailAddress: "primary@x.org", verification: { status: "verified" } },
        ],
      })
    ).toBe("primary@x.org");
    expect(verifiedPrimaryEmail(null)).toBeNull();
  });
});

describe("taking up an invite", () => {
  it("reads only open, unexpired invites", async () => {
    await acceptInvite("u1", "t@school.org", NOW);
    expect(calls[0].filters).toEqual(
      expect.arrayContaining([
        "is:accepted_at:null",
        "is:revoked_at:null",
        `gt:expires_at:${NOW.toISOString()}`,
      ])
    );
  });

  it("claims the invite before adding the member", async () => {
    answers["school_invites.select"] = { data: INVITE, error: null };
    answers["school_invites.update"] = { data: [{ id: "inv-1" }], error: null };
    expect(await acceptInvite("u1", "t@school.org", NOW)).toBe(true);
    expect(writes().map((c) => `${c.table}.${c.op}`)).toEqual([
      "school_invites.update",
      "school_members.upsert",
    ]);
    expect(writes()[0].filters).toEqual(
      expect.arrayContaining([
        "eq:id:inv-1",
        "is:accepted_at:null",
        "is:revoked_at:null",
        `gt:expires_at:${NOW.toISOString()}`,
      ])
    );
  });

  it("adds no member when the claim loses a race, or the invite was revoked meanwhile", async () => {
    answers["school_invites.select"] = { data: INVITE, error: null };
    answers["school_invites.update"] = { data: [], error: null };
    expect(await acceptInvite("u1", "t@school.org", NOW)).toBe(false);
    expect(writes().map((c) => c.table)).toEqual(["school_invites"]);
  });

  it("gives the invite back when the membership cannot be saved", async () => {
    answers["school_invites.select"] = { data: INVITE, error: null };
    answers["school_invites.update"] = { data: [{ id: "inv-1" }], error: null };
    answers["school_members.upsert"] = { data: null, error: { message: "down" } };
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await acceptInvite("u1", "t@school.org", NOW)).toBe(false);
    const release = writes()[2];
    expect(release.values).toEqual({ accepted_at: null, accepted_user_id: null });
    expect(release.filters).toEqual(expect.arrayContaining(["eq:accepted_user_id:u1"]));
  });

  it("does nothing without an email", async () => {
    expect(await acceptInvite("u1", null, NOW)).toBe(false);
    expect(calls).toEqual([]);
  });
});

describe("opening /school", () => {
  it("never takes up an invite while an admin is viewing as the person", async () => {
    auth.isImpersonating = true;
    answers["users.select"] = {
      data: { id: "u1", clerk_id: "clerk_teacher", first_name: "T", email: "t@school.org" },
      error: null,
    };
    answers["school_invites.select"] = { data: INVITE, error: null };
    expect(await loadSchoolContext()).toBeNull();
    expect(writes()).toEqual([]);
    expect(calls.some((c) => c.table === "school_invites")).toBe(false);
  });

  it("does not take up an invite with an unverified email", async () => {
    clerkUser.emailAddresses[0].verification.status = "unverified";
    answers["users.select"] = {
      data: { id: "u1", clerk_id: "clerk_teacher", first_name: "T", email: "t@school.org" },
      error: null,
    };
    answers["school_invites.select"] = { data: INVITE, error: null };
    expect(await loadSchoolContext()).toBeNull();
    expect(writes()).toEqual([]);
  });

  it("marks the context read-only while viewing as a member", async () => {
    auth.isImpersonating = true;
    answers["users.select"] = {
      data: { id: "u1", clerk_id: "clerk_teacher", first_name: "T", email: "t@school.org" },
      error: null,
    };
    answers["school_members.select"] = {
      data: {
        role: "teacher",
        school: {
          id: "school-1",
          name: "Lakeview",
          free_until: "2027-08-31",
          billing_status: "free_year",
          stripe_customer_id: null,
          stripe_subscription_id: null,
        },
      },
      error: null,
    };
    expect((await loadSchoolContext())?.readOnly).toBe(true);
    auth.isImpersonating = false;
    expect((await loadSchoolContext())?.readOnly).toBe(false);
  });
});
