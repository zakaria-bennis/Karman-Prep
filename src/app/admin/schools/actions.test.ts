import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
  ops: [] as FakeOp[],
  admin: true,
}));
const invites = vi.hoisted(() => ({
  save: vi.fn(
    async (_: object): Promise<object | null> => ({ role: "admin" as const, again: false })
  ),
  send: vi.fn(async (_to: string, _m: object) => true),
}));
vi.mock("server-only", () => ({}));
const clerk = vi.hoisted(() => ({ status: "verified" }));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({
    users: {
      getUser: async () => ({
        primaryEmailAddressId: "e",
        emailAddresses: [
          { id: "e", emailAddress: "Dana@lakeview.org", verification: { status: clerk.status } },
        ],
      }),
    },
  }),
}));
vi.mock("@/lib/school/invites", () => ({ saveInvite: invites.save }));
vi.mock("@/lib/school/member-news", () => ({ tellRole: vi.fn() }));
vi.mock("@/lib/school/teachers", () => ({ closeInvites: vi.fn() }));
vi.mock("@/lib/school/email", () => ({ sendInviteEmail: invites.send }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!db.admin) throw new AdminRequiredError();
      return { clerkId: "c1", userId: "admin-1" };
    },
  };
});
vi.mock("@/lib/admin/plans", async () => {
  const { fakeSupabase: make } = await import("@/test/fake-supabase");
  return {
    adminDb: () => {
      return make((op) => (db.ops.push(op), db.answer(op))).client;
    },
  };
});

import { createSchool } from "./actions";
import { createSchoolInput, nextLastDay, sameLastDay } from "./schemas";

const REQ = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b";
const input = {
  name: "Lakeview High School",
  paid: true,
  until: "2030-08-31",
  adminEmail: "Dana@Lakeview.org",
  requestId: "",
};
const on = (table: string, action: FakeOp["action"]) =>
  db.ops.filter((o) => o.table === table && o.action === action);

/** A database with Dana's account, an open request, and no schools yet. */
function world(over: Partial<Record<string, FakeAnswer>> = {}) {
  db.answer = (op) => {
    const k = `${op.table}.${op.action}`;
    if (over[k]) return over[k];
    if (k === "users.select" && op.filters.some(([f]) => f === "eq"))
      return { data: { clerk_id: "c_dana" } };
    if (k === "users.select") return { data: [{ id: "user-dana", email: "dana@lakeview.org" }] };
    if (k === "marketing_leads.select")
      return { data: { id: REQ, details: { school: "Lakeview High School" } } };
    if (k === "schools.select") return { data: [] };
    if (k === "schools.insert") return { data: { id: "school-1" } };
    return {};
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.admin = true;
  db.ops = [];
  world();
});

describe("createSchoolInput", () => {
  it("tidies the name and email and treats a blank request as none", () => {
    const r = createSchoolInput.parse({ ...input, name: "  Lakeview  High " });
    expect(r).toEqual({
      name: "Lakeview High",
      paid: true,
      until: "2030-08-31",
      adminEmail: "dana@lakeview.org",
      requestId: null,
    });
  });

  it("refuses a past last day, a bad email and a made-up request id", () => {
    expect(createSchoolInput.safeParse({ ...input, until: "2020-01-01" }).success).toBe(false);
    expect(createSchoolInput.safeParse({ ...input, until: "2030-02-30" }).success).toBe(false);
    expect(createSchoolInput.safeParse({ ...input, adminEmail: "dana@" }).success).toBe(false);
    expect(createSchoolInput.safeParse({ ...input, requestId: "abc" }).success).toBe(false);
  });

  it("takes neither free nor paid, nor any day, for granted", () => {
    const { paid: _paid, ...noChoice } = input;
    const { until: _until, ...noDay } = input;
    expect(createSchoolInput.safeParse(noChoice).error?.issues[0].message).toBe(
      "Choose Paid until or Free until."
    );
    expect(createSchoolInput.safeParse(noDay).success).toBe(false);
    expect(createSchoolInput.safeParse({ ...input, until: "" }).success).toBe(false);
  });
});

it("starts a move, or opening again, at the day the school has, and at none once that is over", () => {
  const now = new Date("2026-11-12T20:00:00Z");
  expect(sameLastDay("2027-06-30", now)).toBe("2027-06-30");
  expect(sameLastDay("2026-11-12", now)).toBe("2026-11-12");
  expect(sameLastDay("2026-06-30", now)).toBe("");
});

it("offers a year after the day a school has, or after today once that is over", () => {
  const now = new Date("2026-11-12T20:00:00Z");
  expect(nextLastDay("2027-06-30", now)).toBe("2028-06-30");
  expect(nextLastDay("2026-06-30", now)).toBe("2027-11-12");
  expect(nextLastDay("2028-02-29", now)).toBe("2029-03-01");
});

describe("createSchool", () => {
  it("is free only when he gave it free time", async () => {
    const r = await createSchool({ ...input, paid: false });
    expect(on("schools", "insert")[0]?.payload).toEqual({
      name: "Lakeview High School",
      free_until: "2030-08-31",
    });
    expect(r).toMatchObject({ message: expect.stringContaining("free until August 31, 2030") });
  });

  it("creates the school with its admin, found by email whatever its case", async () => {
    const r = await createSchool(input);
    expect(r.ok).toBe(true);
    expect(on("users", "select")[0]?.filters).toContainEqual([
      "ilike",
      "email",
      "dana@lakeview.org",
    ]);
    expect(on("schools", "insert")[0]?.payload).toEqual({
      name: "Lakeview High School",
      free_until: "2030-08-31",
      paid_at: expect.any(String),
    });
    expect(r).toMatchObject({ message: expect.stringContaining("paid until August 31, 2030") });
    expect(on("school_members", "upsert")[0]?.payload).toEqual({
      school_id: "school-1",
      user_id: "user-dana",
      role: "admin",
    });
    expect(on("marketing_leads", "update")).toHaveLength(0);
  });

  it("invites an account whose email is not confirmed yet, and makes nobody admin", async () => {
    clerk.status = "unverified";
    const r = await createSchool(input);
    clerk.status = "verified";
    expect(r).toMatchObject({
      ok: true,
      message: expect.stringMatching(/not an administrator yet.*waits until they sign in/),
    });
    expect(on("school_members", "upsert")).toHaveLength(0);
    expect(invites.save).toHaveBeenCalledTimes(1);
  });

  it("makes no second school when its admin has only an open invite to the first", async () => {
    world({
      "schools.select": { data: [{ id: "school-0" }] },
      "school_invites.select": { data: [{ school_id: "school-0" }] },
      "school_members.select": { data: [] },
    });
    const r = await createSchool(input);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("already runs") });
    expect(on("schools", "insert")).toHaveLength(0);
  });

  it("makes no school for someone who is at another open one", async () => {
    world({
      "school_members.select": {
        data: [{ school_id: "school-0", school: { name: "Oakdale Academy", closed_at: null } }],
      },
    });
    const r = await createSchool(input);
    expect(r).toMatchObject({ ok: false, error: expect.stringContaining("Oakdale Academy") });
    expect(on("schools", "insert")).toHaveLength(0);
  });

  it("invites an admin who has no account yet, by email", async () => {
    world({ "users.select": { data: [] } });
    const r = await createSchool(input);
    expect(r).toMatchObject({ ok: true, message: expect.stringContaining("dana@lakeview.org") });
    expect(on("school_members", "upsert")).toHaveLength(0);
    expect(invites.save).toHaveBeenCalledWith({
      schoolId: "school-1",
      email: "dana@lakeview.org",
      role: "admin",
      byUserId: "admin-1",
    });
    expect(invites.send).toHaveBeenCalledWith("dana@lakeview.org", {
      from: "Karman support",
      school: "Lakeview High School",
      role: "admin",
    });
    // nothing is left behind when the invite cannot be kept
    invites.save.mockResolvedValueOnce(null);
    expect((await createSchool(input)).ok).toBe(false);
    expect(on("schools", "delete")).toHaveLength(1);
  });

  it("makes no second school of a name while its admin's invite is open", async () => {
    world({
      "users.select": { data: [] },
      "schools.select": { data: [{ id: "school-0" }] },
      "school_invites.select": { data: [{ school_id: "school-0" }] },
    });
    expect((await createSchool(input)).ok).toBe(false);
    expect(on("schools", "insert")).toHaveLength(0);
  });

  it("makes nobody the school's admin when two accounts use the email", async () => {
    world({
      "users.select": {
        data: [
          { id: "user-dana", email: "dana@lakeview.org" },
          { id: "user-other", email: "dana@lakeview.org" },
        ],
      },
    });
    const r = await createSchool(input);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("Two Karman accounts") });
    expect(on("schools", "insert")).toHaveLength(0);
  });

  it("matches an email with _ or % in it exactly", async () => {
    await createSchool({ ...input, adminEmail: "d_r%x@lakeview.org" });
    expect(on("users", "select")[0]?.filters).toContainEqual([
      "ilike",
      "email",
      "d\\_r\\%x@lakeview.org",
    ]);
  });

  it("links the request it answers", async () => {
    const r = await createSchool({ ...input, requestId: REQ });
    expect(r.ok).toBe(true);
    expect(on("marketing_leads", "update")[0]?.payload).toEqual({
      details: { school: "Lakeview High School", schoolId: "school-1" },
    });
  });

  it("won't make a second school from the same request", async () => {
    world({
      "marketing_leads.select": { data: { id: REQ, details: { schoolId: "school-0" } } },
    });
    const r = await createSchool({ ...input, requestId: REQ });
    expect(r.ok).toBe(false);
    expect(on("schools", "insert")).toHaveLength(0);
  });

  it("won't make the same school twice for the same admin", async () => {
    world({
      "schools.select": { data: [{ id: "school-0" }] },
      "school_members.select": { data: [{ school_id: "school-0" }] },
    });
    const r = await createSchool(input);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("already runs") });
    expect(on("schools", "insert")).toHaveLength(0);
  });

  it("removes the school again when its admin can't be added", async () => {
    world({ "school_members.upsert": { error: { message: "fk violation" } } });
    const r = await createSchool(input);
    expect(r).toEqual({ ok: false, error: "Couldn't create the school. Try again." });
    expect(on("schools", "delete")[0]?.filters).toContainEqual(["eq", "id", "school-1"]);
  });

  it("is for admins only", async () => {
    db.admin = false;
    expect(await createSchool(input)).toEqual({ ok: false, error: "Admins only." });
    expect(db.ops).toHaveLength(0);
  });
});

it("says who the administrator is when they are a student here, and makes the school on the next press", async () => {
  world({
    "users.select": {
      data: [{ id: "user-dana", role: "student", first_name: "Dana", last_name: "Lee" }],
    },
  });
  expect(await createSchool(input)).toEqual({
    ok: false,
    ask: true,
    error: "dana@lakeview.org is the student account of Dana Lee. Make them an administrator too?",
  });
  expect(on("schools", "insert")).toEqual([]);
  expect((await createSchool({ ...input, sure: true })).ok).toBe(true);
  expect(on("schools", "insert")).toHaveLength(1);
});
