// Pro given until a day lasts through the end of that day where the founder is. Made-up people.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "c_admin", userId: "admin" }),
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
import { actionCompPlan } from "./plan-actions";

const MAYA = "00000000-0000-4000-8000-000000000001";
beforeEach(() => {
  t.tables = { users: [{ id: MAYA, clerk_id: "c_maya" }], plan_grants: [] };
});

it.each([
  ["2099-01-15", "2099-01-16T05:59:59.000Z"],
  ["2099-07-15", "2099-07-16T04:59:59.000Z"],
])("until %s", async (endsOn, expires_at) => {
  const r = await actionCompPlan({ userId: MAYA, planId: "pro", endsOn, reason: "A gift" });
  expect(r.ok).toBe(true);
  expect(t.tables.plan_grants[0]).toMatchObject({ expires_at });
});
