// A teacher invited to a school, signing in for the first time, goes to the school portal (where the
// invite is checked against their verified email and becomes a membership), not the student portal.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_1" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({ clerkId: id }),
}));
const db = vi.hoisted(() => ({
  user: { id: "u1", role: "student", email: "new.teacher@school.org" } as Record<string, unknown>,
  members: 0,
  invites: 0,
  invitesAsked: 0,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "ilike", "is"]) q[m] = () => q;
      q.maybeSingle = async () => ({ data: db.user });
      q.then = (ok: (v: unknown) => unknown) => {
        if (table === "school_invites") db.invitesAsked += 1;
        const count = table === "school_members" ? db.members : db.invites;
        return Promise.resolve({ count }).then(ok);
      };
      return q;
    },
  }),
}));

import { GET as portal } from "./route";

const where = async () =>
  new URL(
    (await portal(new NextRequest("https://karmanprep.com/portal"))).headers.get("location") ?? ""
  ).pathname;

beforeEach(() => {
  db.user = { id: "u1", role: "student", email: "new.teacher@school.org" };
  db.members = 0;
  db.invites = 0;
  db.invitesAsked = 0;
});

describe("a teacher with an open school invite", () => {
  it("goes to the school portal before their membership exists", async () => {
    db.invites = 1;
    expect(await where()).toBe("/school");
  });

  it("a student with no invite still goes to the student portal", async () => {
    expect(await where()).toBe("/dashboard/student");
  });

  it("a member goes to the school portal without the invite read", async () => {
    db.members = 1;
    expect(await where()).toBe("/school");
    expect(db.invitesAsked).toBe(0);
  });

  it("a parent or tutor keeps their own portal", async () => {
    db.invites = 1;
    db.user = { id: "u1", role: "parent", email: "new.teacher@school.org" };
    expect(await where()).toBe("/dashboard/parent");
    db.user = { id: "u1", role: "tutor", email: "new.teacher@school.org" };
    expect(await where()).toBe("/tutor");
  });
});
