// The role every portal's guard reads (parent, tutor, the practice page): a read that failed is an
// error, never "no role", which sent the visitor to the student portal and on to /onboarding.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
/** The "view as" cookie: none by default. */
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
const users = vi.hoisted(() => ({ answer: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => users.answer() }) }) }),
  }),
}));

const { fetchUserRole, resolveEffectiveClerkId } = await import("./admin");
const { AccountReadError } = await import("@/lib/auth/account-read");

beforeEach(() => {
  users.answer.mockReset();
  viewAs.userId = undefined;
});

it("reads the role", async () => {
  users.answer.mockResolvedValue({ data: { role: "parent" }, error: null });
  expect(await fetchUserRole("user_p1")).toBe("parent");
});

it("no account, read and not there, is no role", async () => {
  users.answer.mockResolvedValue({ data: null, error: null });
  expect(await fetchUserRole("user_n1")).toBeNull();
});

it("a deleted account has no role", async () => {
  users.answer.mockResolvedValue({
    data: { role: "student", email: "x@deleted.invalid" },
    error: null,
  });
  expect(await fetchUserRole("user_x1")).toBeNull();
});

it("a read that failed twice throws instead of saying no role", async () => {
  users.answer.mockResolvedValue({ data: null, error: { message: "fetch failed" } });
  await expect(fetchUserRole("user_d1")).rejects.toBeInstanceOf(AccountReadError);
  expect(users.answer).toHaveBeenCalledTimes(2);
});

it("whose account: with no view-as cookie an unread role leaves the visitor themselves", async () => {
  users.answer.mockResolvedValue({ data: null, error: { message: "fetch failed" } });
  expect(await resolveEffectiveClerkId("user_e1")).toMatchObject({
    clerkId: "user_e1",
    isImpersonating: false,
  });
});

it("whose account: with a view-as cookie an unread role fails closed (never the admin's own account)", async () => {
  viewAs.userId = "u-target";
  users.answer.mockResolvedValue({ data: null, error: { message: "fetch failed" } });
  await expect(resolveEffectiveClerkId("user_e2")).rejects.toBeInstanceOf(AccountReadError);
});
