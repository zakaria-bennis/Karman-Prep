import { beforeEach, describe, expect, it, vi } from "vitest";

/** The admin check: only a role that was read and is "admin" gets in; a failed read gets nobody in, and
 *  is not mistaken for "not an admin". */
const m = vi.hoisted(() => ({
  signedIn: true,
  answers: [] as Array<{ data: unknown; error: unknown }>,
}));
vi.mock("@/lib/auth/dev-auth", () => ({
  safeAuth: async () => ({ userId: m.signedIn ? "clerk_1" : null }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => m.answers.shift() ?? { data: null, error: null } }),
      }),
    }),
  }),
}));

import { AdminRequiredError, adminOrNull, requireAdmin } from "./admin-guard";

const admin = { data: { id: "u1", role: "admin" }, error: null };
const down = { data: null, error: { message: "fetch failed" } };

beforeEach(() => {
  m.signedIn = true;
  m.answers = [];
});

describe("requireAdmin", () => {
  it("lets an admin in, and nobody else", async () => {
    m.answers = [admin];
    await expect(requireAdmin()).resolves.toEqual({ clerkId: "clerk_1", userId: "u1" });
    m.answers = [{ data: { id: "u2", role: "tutor" }, error: null }];
    await expect(requireAdmin()).rejects.toBeInstanceOf(AdminRequiredError);
    m.answers = [{ data: null, error: null }];
    await expect(requireAdmin()).rejects.toBeInstanceOf(AdminRequiredError);
    m.signedIn = false;
    await expect(requireAdmin()).rejects.toThrow("Not signed in");
  });
  it("tries a failed read once more", async () => {
    m.answers = [down, admin];
    await expect(requireAdmin()).resolves.toMatchObject({ userId: "u1" });
  });
  it("throws when both fail: not let in, and not called a stranger", async () => {
    m.answers = [down, down];
    const err = await requireAdmin().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(AdminRequiredError);
    m.answers = [down, down];
    await expect(adminOrNull()).resolves.toBeNull();
  });
});
