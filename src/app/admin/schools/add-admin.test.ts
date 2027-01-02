// Someone the school had invited, whom the admin then adds: they are in, so the invite no longer waits.
import { expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  failed: null as { message: string } | null,
  close: vi.fn(async (..._: unknown[]) => undefined),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/plans", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    adminDb: () =>
      fakeSupabase((op) =>
        op.table === "users" ? { data: { clerk_id: "c1" } } : { data: null, error: t.failed }
      ).client,
  };
});
vi.mock("@/lib/auth/proven-email", () => ({ provenEmail: async () => true }));
vi.mock("@/lib/school/member-news", () => ({ tellRole: vi.fn() }));
vi.mock("@/lib/school/email", () => ({ sendInviteEmail: vi.fn() }));
vi.mock("@/lib/school/invites", () => ({ saveInvite: vi.fn() }));
vi.mock("@/lib/school/teachers", () => ({ closeInvites: t.close }));
import { addAdmin } from "./add-admin";

const add = () =>
  addAdmin({ id: "s1", name: "Lakeside High" }, "priya@example.test", "u1", {
    userId: "a1",
    clerkId: "c0",
  } as Parameters<typeof addAdmin>[3]);

it("closes the invites still open for someone it puts in the school", async () => {
  expect(await add()).toContain("is now an administrator");
  expect(t.close).toHaveBeenCalledWith("s1", "priya@example.test");
});

it("leaves the invite open when they could not be added", async () => {
  t.close.mockClear();
  t.failed = { message: "down" };
  expect(await add()).toBeNull();
  expect(t.close).not.toHaveBeenCalled();
});
