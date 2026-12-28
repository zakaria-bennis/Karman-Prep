import { beforeEach, describe, expect, it, vi } from "vitest";

const adminOrNull = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/admin-guard", () => ({ adminOrNull }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "1" }) }) }));
vi.mock("@/lib/plans", () => ({
  PLAN_ENTITLEMENTS: { free: { fullLengthTestLimit: 0 } },
  getPlan: async () => ({ planId: "pro", entitlements: { fullLengthTestLimit: 20 } }),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({}) }));

import { examAccess, mayTest } from "./access";

beforeEach(() => adminOrNull.mockReset());

describe("the exam test switch", () => {
  it("is refused to a student on every copy of the site, even with its cookie set", async () => {
    adminOrNull.mockResolvedValue(null);
    expect(await mayTest()).toBe(false);
    expect((await examAccess("student")).testSwitch).toBe(false);
  });

  it("works for an admin", async () => {
    adminOrNull.mockResolvedValue({ clerkId: "admin", userId: "1" });
    expect(await mayTest()).toBe(true);
    expect((await examAccess("admin")).testSwitch).toBe(true);
  });
});
