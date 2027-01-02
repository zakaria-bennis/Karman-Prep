// The parent portal's door: a new account is asked who it is for, and everyone with a record goes where they did.
import { expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ role: null as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "new" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async (clerkId: string) => ({ clerkId, isImpersonating: false }),
  resolveEffectiveRole: async () => t.role,
}));
vi.mock("@/components/admin/ViewAsBanner", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
}));
import Layout from "./layout";

it.each([
  // /portal asks: src/app/portal/route.test.ts
  [null, "to /portal"],
  ["student", "to /dashboard/student"],
  ["tutor", "to /dashboard/student"],
])("%s goes %s", async (role, to) => {
  t.role = role;
  await expect(Layout({ children: null })).rejects.toThrow(to);
});

it("lets a parent in", async () => {
  t.role = "parent";
  await expect(Layout({ children: null })).resolves.toBeTruthy();
});
