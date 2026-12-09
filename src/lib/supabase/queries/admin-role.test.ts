// The role every portal's guard reads (parent, tutor, the practice page): a read that failed is an
// error, never "no role", which sent the visitor to the student portal and on to /onboarding.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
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

const { fetchUserRole } = await import("./admin");
const { AccountReadError } = await import("@/lib/auth/account-read");

beforeEach(() => users.answer.mockReset());

it("reads the role", async () => {
  users.answer.mockResolvedValue({ data: { role: "parent" }, error: null });
  expect(await fetchUserRole("user_p1")).toBe("parent");
});

it("no account, read and not there, is no role", async () => {
  users.answer.mockResolvedValue({ data: null, error: null });
  expect(await fetchUserRole("user_n1")).toBeNull();
});

it("a read that failed twice throws instead of saying no role", async () => {
  users.answer.mockResolvedValue({ data: null, error: { message: "fetch failed" } });
  await expect(fetchUserRole("user_d1")).rejects.toBeInstanceOf(AccountReadError);
  expect(users.answer).toHaveBeenCalledTimes(2);
});
