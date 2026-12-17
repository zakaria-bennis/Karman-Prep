// viewingAs, unmocked: the real resolveEffectiveClerkId over a fake cookie jar and users table.
// Only an admin with a view-as cookie pointing at a non-admin is "viewing"; a tutor, an admin
// without the cookie, and an admin pointing at another admin act as themselves.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const jar = vi.hoisted(() => ({ target: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "karman_impersonate_user_id" && jar.target ? { value: jar.target } : undefined,
  }),
}));
const USERS: Record<string, { clerk_id: string; role: string }> = {
  "u-admin": { clerk_id: "admin_clerk", role: "admin" },
  "u-admin2": { clerk_id: "admin2_clerk", role: "admin" },
  "u-tutor": { clerk_id: "tutor_clerk", role: "tutor" },
  "u-student": { clerk_id: "student_clerk", role: "student" },
};
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      let by: [string, string] = ["", ""];
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.eq = (col: string, val: string) => ((by = [col, val]), chain);
      chain.maybeSingle = async () => {
        const row =
          by[0] === "id" ? USERS[by[1]] : Object.values(USERS).find((u) => u.clerk_id === by[1]);
        return { data: row ?? null, error: null };
      };
      return chain;
    },
  }),
}));

import { viewingAs } from "./viewing";

beforeEach(() => {
  jar.target = undefined;
});

describe("viewingAs", () => {
  it("is false for a tutor, even with a stray cookie (only admins can view as anyone)", async () => {
    jar.target = "u-student";
    expect(await viewingAs("tutor_clerk")).toBe(false);
  });

  it("is false for an admin acting as themself", async () => {
    expect(await viewingAs("admin_clerk")).toBe(false);
  });

  it("is true for an admin viewing as a tutor or a student", async () => {
    jar.target = "u-tutor";
    expect(await viewingAs("admin_clerk")).toBe(true);
    jar.target = "u-student";
    expect(await viewingAs("admin_clerk")).toBe(true);
  });

  it("is false when the cookie points at another admin or at nobody", async () => {
    jar.target = "u-admin2";
    expect(await viewingAs("admin_clerk")).toBe(false);
    jar.target = "u-gone";
    expect(await viewingAs("admin_clerk")).toBe(false);
  });
});
