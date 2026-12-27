// Who is sent to onboarding: a student whose account could not be read for a moment is NOT (seen on
// the dev server, 2026-12-09: a portal reload landed a student with an account on /onboarding). Only
// an account that was read and is not there yet goes, as before.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const nav = vi.hoisted(() => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("next/navigation", () => nav);
vi.mock("@/lib/auth/account-read", async (real) => {
  const mod = await real<typeof import("@/lib/auth/account-read")>();
  // no wait before the second try, in tests
  return { ...mod, readAccount: (read: never) => mod.readAccount(read, 0) };
});
const shared = vi.hoisted(() => ({ row: vi.fn() }));
vi.mock("./account", () => ({
  accountRow: shared.row,
  signedInStudent: async () => ({ clerkId: "user_a", isImpersonating: false }),
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "free", entitlements: {} }) }));
vi.mock("@/lib/plans/request-source", () => ({ requestPlanSource: () => undefined }));
vi.mock("@/lib/plans/tester", () => ({ isTesterPlan: () => false }));
vi.mock("./homework", () => ({
  countOpenHomework: async () => 0,
  taughtRows: async () => ({
    cohorts: [],
    tutors: [],
    seats: [],
    tutorWork: [],
    catalogWork: [],
    trials: [],
    failed: false,
  }),
}));
/** What a read of the users row answers (the context's second look); every other read finds nothing. */
const users = vi.hoisted(() => ({ answer: vi.fn() }));
vi.mock("@/lib/supabase/server", () => {
  const query = (table: string) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "is", "gte", "not", "limit", "order", "range"]) q[m] = () => q;
    q.maybeSingle = () => (table === "users" ? users.answer() : { data: null, error: null });
    q.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
      Promise.resolve({ data: [], count: 0, error: null }).then(ok, bad);
    return q;
  };
  return { createAdminClient: () => ({ from: query }) };
});

const { loadStudentContext } = await import("./context");
const { AccountReadError } = await import("@/lib/auth/account-read");

const down = { message: "TypeError: fetch failed" };

beforeEach(() => {
  nav.redirect.mockClear();
  shared.row.mockReset();
  users.answer.mockReset();
});

it("an account that could not be read is an error, not a trip to onboarding", async () => {
  shared.row.mockRejectedValue(new AccountReadError(down));
  await expect(loadStudentContext()).rejects.toBeInstanceOf(AccountReadError);
  expect(nav.redirect).not.toHaveBeenCalled();
});

it("the second look failing twice is an error too", async () => {
  shared.row.mockResolvedValue(null);
  users.answer.mockResolvedValue({ data: null, error: down });
  await expect(loadStudentContext()).rejects.toBeInstanceOf(AccountReadError);
  expect(users.answer).toHaveBeenCalledTimes(2);
  expect(nav.redirect).not.toHaveBeenCalled();
});

it("the second look failing once, then finding the account, opens the portal", async () => {
  shared.row.mockResolvedValue(null);
  users.answer
    .mockResolvedValueOnce({ data: null, error: down })
    .mockResolvedValueOnce({ data: { id: "u-1", first_name: "Ada" }, error: null });
  const ctx = await loadStudentContext();
  expect(ctx.userId).toBe("u-1");
  expect(nav.redirect).not.toHaveBeenCalled();
});

it("a brand-new account, read and not there, still goes to onboarding", async () => {
  shared.row.mockResolvedValue(null);
  users.answer.mockResolvedValue({ data: null, error: null });
  await expect(loadStudentContext()).rejects.toThrow("NEXT_REDIRECT /onboarding");
  expect(nav.redirect).toHaveBeenCalledWith("/onboarding");
});
