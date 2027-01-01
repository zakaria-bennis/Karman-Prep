// What he is told of the email to an applicant: it went, it waits to be tried again, or it never will be.
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ once: vi.fn(), waits: vi.fn(), log: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/mail/again", () => ({ sendOnce: m.once, isWaiting: m.waits }));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: m.log }));
vi.mock("@/lib/apply/open-account", () => ({ OPEN_DAYS: 30 }));
vi.mock("@/lib/apply/store", () => ({
  decide: async () => ({ name: "Dana West", email: "dana@example.com", at: "t1" }),
  remove: vi.fn(),
  saveNote: vi.fn(),
}));
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://example.com" }));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ userId: "a1" }),
}));
import { decideApplication, deleteApplication } from "./actions";

const ID = "00000000-0000-4000-8000-000000000001";
const said = async (status = "accepted") => {
  const r = await decideApplication({ id: ID, status });
  return r.ok ? r.message : r.error;
};
beforeEach(() => vi.clearAllMocks());

it("says which of the three it was", async () => {
  m.once.mockResolvedValue(true);
  expect(await said()).toBe("Moved to Accepted. The email is on its way.");
  m.once.mockResolvedValue(false);
  m.waits.mockResolvedValue(true);
  expect(await said()).toMatch(/did not go yet\. If it never does, Today says so/);
  expect(m.waits).toHaveBeenCalledWith(`application:${ID}:accepted:t1`);
  m.waits.mockResolvedValue(false);
  expect(await said("declined")).toMatch(/will not be tried again\. Write to them yourself/);
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.once.mockRejectedValue(new Error("log down"));
  expect(await said()).toMatch(/will not be tried again/);
});

it("emails nobody for the other moves", async () => {
  expect(await said("call")).toMatch(/Nothing was emailed/);
  expect(m.once).not.toHaveBeenCalled();
});

it("keeps nothing that names a deleted applicant, in the log either", async () => {
  expect((await deleteApplication({ id: ID })).ok).toBe(true);
  expect(m.log.mock.lastCall!.slice(1)).toEqual([
    "application",
    `apply:${ID}`,
    "An application was deleted",
  ]);
});
