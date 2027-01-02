// @vitest-environment jsdom
// A workshop open in two windows: saving sends what this one changed, and writes nothing else.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FakeOp } from "@/test/fake-supabase";

const t = vi.hoisted(() => ({
  ops: [] as FakeOp[],
  W: "55555555-5555-4555-8555-555555555555",
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "c", userId: "boss" }),
}));
vi.mock("@/lib/admin/portal/db", async (actual) => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  const row = {
    id: t.W,
    title: "Commas",
    starts_at: "2099-01-04T23:00:00Z",
    ends_at: "2099-01-05T00:00:00Z",
  };
  return {
    ...(await actual<typeof import("@/lib/admin/portal/db")>()),
    adb: () =>
      fakeSupabase((op) => (t.ops.push(op), { data: op.action === "select" ? row : [row] })).client,
  };
});
import WorkshopFields from "./WorkshopFields";

beforeEach(() => {
  t.ops = [];
});
afterEach(cleanup);

it("writes the topic alone when only the topic was changed", async () => {
  render(
    <WorkshopFields
      which={{ id: t.W }}
      title="Commas"
      hostId={null}
      joinUrl="https://example.com/old"
      hosts={[]}
    />
  );
  fireEvent.change(screen.getByLabelText(/^Topic/), { target: { value: "Semicolons" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(t.ops.some((o) => o.action === "update")).toBe(true));
  const [write] = t.ops.filter((o) => o.action === "update");
  expect(Object.keys(write.payload as object).filter((k) => k !== "updated_at")).toEqual(["title"]);
});
