// Who may change an account from the student portal: the student, and for their own display choices an
// admin on their own account. Never anyone viewing as someone else.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ role: "student", viewingAs: false }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_me" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (id: string) => ({
    clerkId: m.viewingAs ? "user_viewed" : id,
    isImpersonating: m.viewingAs,
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const q = {
      from: () => q,
      select: () => q,
      eq: () => q,
      maybeSingle: async () => ({ data: { id: "1", clerk_id: "user_me", role: m.role } }),
    };
    return q;
  },
}));

import { ownStudent, PREVIEW } from "./own-student";

beforeEach(() => Object.assign(m, { role: "student", viewingAs: false }));

it("lets a student change their account", async () => {
  expect((await ownStudent()).ok).toBe(true);
});

it("lets an admin in on their own account only where admins are asked for", async () => {
  m.role = "admin";
  expect((await ownStudent()).ok).toBe(false);
  expect((await ownStudent({ adminToo: true })).ok).toBe(true);
});

it("refuses every other role, and anyone viewing as a student", async () => {
  for (const role of ["parent", "tutor"]) {
    m.role = role;
    expect((await ownStudent({ adminToo: true })).ok).toBe(false);
  }
  Object.assign(m, { role: "student", viewingAs: true });
  expect(await ownStudent({ adminToo: true })).toEqual({ ok: false, error: PREVIEW });
});
