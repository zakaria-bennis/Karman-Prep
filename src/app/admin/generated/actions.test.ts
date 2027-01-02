// The release switch for graded generated questions: admins only, the state he chose (never a flip),
// and never "on" when nothing graded is ready.
import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  admin: true,
  ready: 7,
  unsorted: false,
  saved: [] as [boolean, string][],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!m.admin) throw new AdminRequiredError("Admin role required");
      return { clerkId: "admin_clerk", userId: "admin-uuid" };
    },
  };
});
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: async () => true }));
vi.mock("@/lib/generator/admin", () => ({
  generatedAmong: async () => [],
  reportGeneratedQuestion: async () => ({
    reportId: null,
    was: { import_status: "ok", publish_status: "held" },
  }),
}));
vi.mock("@/lib/generator/switch", () => ({
  gradedReadyCount: async () => m.ready,
  gradedUnsorted: async () => m.unsorted,
  setGradedShown: async (on: boolean, by: string) => void m.saved.push([on, by]),
}));

const { reportGenerated, setGradedRelease } = await import("./actions");

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear();
  m.admin = true;
  m.ready = 7;
  m.unsorted = false;
  m.saved = [];
});

describe("setGradedRelease", () => {
  it("saves the state asked for, each way", async () => {
    expect(await setGradedRelease({ on: true })).toEqual({ ok: true });
    expect(await setGradedRelease({ on: true })).toEqual({ ok: true });
    expect(await setGradedRelease({ on: false })).toEqual({ ok: true });
    expect(m.saved).toEqual([
      [true, "admin_clerk"],
      [true, "admin_clerk"],
      [false, "admin_clerk"],
    ]);
  });

  it("refuses to turn on when no graded question is ready, but always turns off", async () => {
    m.ready = 0;
    expect(await setGradedRelease({ on: true })).toMatchObject({ ok: false });
    expect(await setGradedRelease({ on: false })).toEqual({ ok: true });
    expect(m.saved).toEqual([[false, "admin_clerk"]]);
  });

  it("refuses to turn on while they are filed under the older skills, but always turns off", async () => {
    m.unsorted = true;
    expect(await setGradedRelease({ on: true })).toMatchObject({ ok: false });
    expect(await setGradedRelease({ on: false })).toEqual({ ok: true });
    expect(m.saved).toEqual([[false, "admin_clerk"]]);
  });

  it("is refused to anyone but an admin, and takes only true or false", async () => {
    m.admin = false;
    expect(await setGradedRelease({ on: false })).toEqual({
      ok: false,
      error: "Only admins can do this.",
    });
    m.admin = true;
    expect((await setGradedRelease({ on: "yes" })).ok).toBe(false);
    expect(m.saved).toEqual([]);
  });
});

it("pulls a question out and leaves the page he is on as it is, so its Undo stays", async () => {
  const got = await reportGenerated({
    questionId: "11111111-1111-4111-8111-111111111111",
    reason: "Two right answers",
  });
  expect(got).toMatchObject({ ok: true, undo: { reportId: null } });
  expect(revalidatePath).not.toHaveBeenCalled();
});
