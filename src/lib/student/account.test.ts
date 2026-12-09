// The account row shared by the student layout and page: a read that failed is an error (the error
// screen), never "no account", which sent a student with an account to /onboarding (2026-12-09).
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: null }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ resolveEffectiveClerkId: vi.fn() }));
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

const { accountRow } = await import("./account");
const { AccountReadError } = await import("@/lib/auth/account-read");

beforeEach(() => users.answer.mockReset());

it("the row, when it is there", async () => {
  users.answer.mockResolvedValue({ data: { id: "u-1" }, error: null });
  expect(await accountRow("user_r1")).toEqual({ id: "u-1" });
});

it("null only when the read worked and found no account", async () => {
  users.answer.mockResolvedValue({ data: null, error: null });
  expect(await accountRow("user_r2")).toBeNull();
});

it("a read that failed twice throws instead of saying there is no account", async () => {
  users.answer.mockResolvedValue({ data: null, error: { message: "fetch failed" } });
  await expect(accountRow("user_r3")).rejects.toBeInstanceOf(AccountReadError);
});
