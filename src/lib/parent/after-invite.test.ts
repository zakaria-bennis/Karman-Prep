// The free test is for a new student; a plan or any finished practice means the portal (G161).
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ plan: vi.fn(), runs: [] as Record<string, unknown>[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans/resolve", () => ({ getPlan: m.plan }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase({ quiz_runs: m.runs }).client };
});
const { STUDENT_PORTAL, afterInvite } = await import("./after-invite");

beforeEach(() => {
  m.runs = [];
  m.plan.mockResolvedValue({ planId: "free" });
});

it("sends a new student to the free test", async () => {
  m.runs = [{ id: "open", student_id: "kid", completed_at: null }];
  expect(await afterInvite("kid")).toBe("/learn/diagnostic");
});

it("sends one who pays, or who has practiced, to their portal", async () => {
  m.plan.mockResolvedValueOnce({ planId: "private-10" });
  expect(await afterInvite("kid")).toBe(STUDENT_PORTAL);
  m.runs = [{ id: "done", student_id: "kid", completed_at: "2026-12-01T00:00:00Z" }];
  expect(await afterInvite("kid")).toBe(STUDENT_PORTAL);
});

it("sends them to the portal when that cannot be read", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  m.plan.mockRejectedValueOnce(new Error("down"));
  expect(await afterInvite("kid")).toBe(STUDENT_PORTAL);
});
