// studentContextFor's onAccount: the portal's account reads start on it, so it must come once the
// account row and plan are in, before the teachers and open homework are counted, and carry exactly
// the plan the finished context holds.
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const row = vi.hoisted(() => ({
  value: { id: "u-1", first_name: "Ada" } as Record<string, unknown> | null,
  impersonating: false,
}));
vi.mock("./account", () => ({
  accountRow: async () => row.value,
  signedInStudent: async () => ({ clerkId: "user_a", isImpersonating: row.impersonating }),
}));
const plan = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: plan.read }));
vi.mock("@/lib/plans/request-source", () => ({ requestPlanSource: () => undefined }));
vi.mock("@/lib/plans/tester", () => ({ isTesterPlan: () => false }));
// teachers and open homework are held until the test lets them go
const hold = vi.hoisted(() => {
  let release: () => void = () => {};
  const gate = { promise: Promise.resolve(), open: () => release() };
  return {
    gate,
    reset() {
      gate.promise = new Promise<void>((r) => (release = r));
    },
  };
});
vi.mock("./homework", () => ({
  countOpenHomework: async () => (await hold.gate.promise, 0),
  taughtRows: async () => (
    await hold.gate.promise,
    { cohorts: [], tutors: [], seats: [], tutorWork: [], catalogWork: [], trials: [] }
  ),
}));
vi.mock("@/lib/supabase/server", () => {
  const query = () => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "is", "gte", "not", "limit", "maybeSingle"]) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
      hold.gate.promise.then(() => ({ data: [], count: 0, error: null })).then(ok, bad);
    return q;
  };
  return { createAdminClient: () => ({ from: query }) };
});

const { loadStudentContext, studentContextFor } = await import("./context");
const { studentPlan } = await import("./plan-gate");

beforeEach(() => {
  hold.reset();
  plan.read.mockReset();
  row.value = { id: "u-1", first_name: "Ada" };
  row.impersonating = false;
});

it("tells the page whether an admin is viewing as the student (nothing may be written then)", async () => {
  plan.read.mockResolvedValue({ planId: "free", entitlements: studentPlan("free").entitlements });
  hold.gate.open();
  const own = vi.fn();
  await loadStudentContext(own);
  expect(own).toHaveBeenCalledWith("user_a", false);
  row.impersonating = true;
  const viewing = vi.fn();
  await loadStudentContext(viewing);
  expect(viewing).toHaveBeenCalledWith("user_a", true);
});

it("gives the account id and plan before the teachers and homework are counted", async () => {
  plan.read.mockResolvedValue({ planId: "free", entitlements: studentPlan("free").entitlements });
  const onAccount = vi.fn();
  const done = studentContextFor("user_a", false, onAccount);
  await vi.waitFor(() => expect(onAccount).toHaveBeenCalledTimes(1));
  const account = onAccount.mock.calls[0][0];
  expect(account.userId).toBe("u-1");
  hold.gate.open();
  const ctx = await done;
  expect(ctx?.userId).toBe(account.userId);
  expect(ctx?.plan).toEqual(account.plan);
});

it("gives the Free plan, as the context does, when the plan cannot be read", async () => {
  plan.read.mockRejectedValue(new Error("down"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  const onAccount = vi.fn();
  const done = studentContextFor("user_a", false, onAccount);
  await vi.waitFor(() => expect(onAccount).toHaveBeenCalledTimes(1));
  hold.gate.open();
  const ctx = await done;
  expect(onAccount.mock.calls[0][0].plan).toEqual(studentPlan("free"));
  expect(ctx?.plan).toEqual(studentPlan("free"));
});

it("is never called for a student with no account yet", async () => {
  row.value = null;
  plan.read.mockResolvedValue(null);
  hold.gate.open();
  const onAccount = vi.fn();
  expect(await studentContextFor("user_a", false, onAccount)).toBeNull();
  await new Promise((r) => setTimeout(r, 0));
  expect(onAccount).not.toHaveBeenCalled();
});

it("gives a student in the free month after a Cohort paid in full their own study plan", async () => {
  const pro = { planId: "pro", entitlements: studentPlan("pro").entitlements };
  hold.gate.open();
  plan.read.mockResolvedValue({ ...pro, sources: [{ kind: "purchase", planId: "pro" }] });
  expect((await studentContextFor("user_a"))?.ownPlan).toBe(true);
  // a Pro plan they pay for goes by who teaches them, as before
  plan.read.mockResolvedValue({ ...pro, sources: [{ kind: "subscription", planId: "pro" }] });
  expect((await studentContextFor("user_a"))?.ownPlan).toBeUndefined();
});
