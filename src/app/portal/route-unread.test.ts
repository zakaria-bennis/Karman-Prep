// /portal when the account cannot be read for a moment, with the real account-id reader: it falls
// through to the student portal, whose layout reads again and shows the error screen with Try again if
// it still cannot. Never a bare 500 page, never /onboarding (PR 514 review).
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_u1" }) }));
/** The "view as" cookie an admin carries: none by default. */
const viewAs = vi.hoisted(() => ({ userId: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "karman_impersonate_user_id" && viewAs.userId ? { value: viewAs.userId } : undefined,
  }),
}));
vi.mock("@/lib/auth/account-read", async (real) => {
  const mod = await real<typeof import("@/lib/auth/account-read")>();
  return { ...mod, readAccount: (read: never) => mod.readAccount(read, 0) };
});
/** Every read of the database fails. */
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "order", "limit"]) q[m] = () => q;
    q.maybeSingle = async () => ({ data: null, error: { message: "fetch failed" } });
    q.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({ data: null, count: null, error: { message: "fetch failed" } }).then(ok);
    return { from: () => q };
  },
}));

const { GET } = await import("./route");

beforeEach(() => {
  viewAs.userId = undefined;
});

it("an unread account goes to the student portal: never a bare 500, never /onboarding", async () => {
  const res = await GET(new NextRequest("https://karmanprep.com/portal"));
  expect(res.status).toBe(307);
  expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/dashboard/student");
});

it("an admin viewing as someone, role unread: the student portal too, never a bare 500", async () => {
  viewAs.userId = "u-target";
  const res = await GET(new NextRequest("https://karmanprep.com/portal"));
  expect(res.status).toBe(307);
  expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/dashboard/student");
});
