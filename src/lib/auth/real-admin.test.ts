// The "view as" cookies count only for a real admin: anyone can set them by hand (review finding P3).
import { beforeEach, describe, expect, it, vi } from "vitest";

const who = vi.hoisted(() => ({
  clerkId: "admin_1" as string | null,
  role: "admin" as string | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: who.clerkId }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => who.role }));

import { isRealAdmin, viewAsFor } from "./real-admin";

const asked = { role: "student", userId: "22222222-2222-4222-8222-222222222222" };

beforeEach(() => {
  who.clerkId = "admin_1";
  who.role = "admin";
});

describe("viewAsFor", () => {
  it("keeps the cookies for a real admin", async () => {
    expect(await viewAsFor(asked)).toEqual(asked);
  });
  it("drops them for a student who set them by hand", async () => {
    who.role = "student";
    expect(await viewAsFor(asked)).toEqual({ role: null, userId: null });
  });
  it("drops them when signed out", async () => {
    who.clerkId = null;
    expect(await viewAsFor(asked)).toEqual({ role: null, userId: null });
    expect(await isRealAdmin()).toBe(false);
  });
});
